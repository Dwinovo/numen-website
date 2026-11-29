import { type Db, escapeLike, type Tx, uniqueViolation } from "@numen/db-kit";
import { AppError, type Clock, isId, newId, type ObjectStorage, systemClock, type TtlStore } from "@numen/kernel";
import { and, asc, count, desc, eq, inArray, notInArray, type SQL, sql } from "drizzle-orm";
import { resource, resourceTag, resourceVersion, tag, type VersionPayload, versionFile } from "./db/schema";
import type { KindRegistry } from "./kinds/registry";
import type { ResourceMeta } from "./kinds/types";
import { compareVersions, isValidVersion } from "./semver";

export interface License {
  /** SPDX 标识，如 CC-BY-4.0；保留所有权利用 ARR */
  key: string;
  label: string;
}

export interface TagDefinition {
  key: string;
  label: string;
  /** 适用的资源类型；不填表示所有类型都能用 */
  kinds?: readonly string[];
}

export interface CatalogDeps {
  db: Db;
  kinds: KindRegistry;
  store: TtlStore;
  storage: ObjectStorage;
  licenses: readonly License[];
  clock?: Clock;
}

export interface VersionFileRecord {
  path: string;
  size: number;
  sha256: string;
  content: string;
}

export interface SubmitVersionInput {
  kind: string;
  authorId: string;
  /** 谁提交的（管理员代传时和作者不同）；系统导入为空 */
  submittedBy: string | null;
  meta: ResourceMeta;
  license: string;
  tags: readonly string[];
  version: string;
  notes: string;
  payload: VersionPayload;
  files: readonly VersionFileRecord[];
  /** true：直接公开；false：等审核。由发布流程按审核策略决定 */
  publish: boolean;
}

export type ListSort = "recent" | "downloads" | "likes";

export interface ListQuery {
  kind?: string | undefined;
  q?: string | undefined;
  /** 同时带有这些标签的资源（取交集） */
  tags?: readonly string[] | undefined;
  authorId?: string | undefined;
  sort?: ListSort | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

export interface ResourceCard {
  id: string;
  kind: string;
  authorId: string;
  name: string;
  title: string;
  summary: string;
  tags: string[];
  version: string;
  downloadCount: number;
  likeCount: number;
  lastReleasedAt: Date;
}

export interface VersionSummary {
  id: string;
  version: string;
  notes: string;
  publishedAt: Date;
  payload: VersionPayload;
}

export interface ResourceDetail extends ResourceCard {
  license: string;
  publishedAt: Date;
  versions: VersionSummary[];
  /** 最新版本的文件清单（外链类资源为空） */
  files: { path: string; size: number }[];
  /** 最新版本的说明文档路径和内容（外链类资源为空） */
  readmePath: string | null;
  readme: string | null;
}

export type DownloadTarget =
  | { type: "redirect"; url: string }
  | { type: "inline"; body: Uint8Array; contentType: string; fileName: string };

const MAX_TAGS = 5;
const MAX_PAGE_SIZE = 48;
const DOWNLOAD_DEDUPE_SECONDS = 86400;

export function createCatalog(deps: CatalogDeps) {
  const { db, kinds } = deps;
  const clock = deps.clock ?? systemClock;

  const invalid = (message: string, details?: Record<string, unknown>) =>
    new AppError("invalid", "catalog.submission_invalid", message, details);

  async function assertSubmittable(input: SubmitVersionInput) {
    const kind = kinds.get(input.kind);
    if (kind.delivery !== input.payload.delivery) throw new Error(`${kind.key} 的交付方式是 ${kind.delivery}`);
    if (!deps.licenses.some((l) => l.key === input.license)) throw invalid("不支持这个许可证");
    if (!isValidVersion(input.version)) throw invalid("版本号要写成 主.次.修订，如 1.0.0");
    const tags = [...new Set(input.tags)];
    if (tags.length > MAX_TAGS) throw invalid(`最多选 ${MAX_TAGS} 个标签`);
    if (tags.length > 0) {
      const known = await db.select({ key: tag.key, kinds: tag.kinds }).from(tag).where(inArray(tag.key, tags));
      const usable = known.filter((t) => t.kinds.length === 0 || t.kinds.includes(kind.key));
      if (usable.length !== tags.length) throw invalid(`有不存在或不适用于${kind.label}的标签`);
    }
    return tags;
  }

  /** 把一个版本设为公开，并把它的元信息复制到资源上。 */
  async function publishInTx(tx: Tx, versionId: string) {
    const now = clock.now();
    const [v] = await tx
      .update(resourceVersion)
      .set({ status: "published", publishedAt: now, statusReason: null })
      .where(and(eq(resourceVersion.id, versionId), eq(resourceVersion.status, "pending_review")))
      .returning();
    if (!v) throw new AppError("conflict", "catalog.version_not_pending", "这个版本不在待审核状态");

    const [r] = await tx.select().from(resource).where(eq(resource.id, v.resourceId)).for("update");
    if (!r) throw new Error("版本对应的资源不存在");
    // 审核顺序可能和提交顺序不同：只有比当前最新的更新，才替换线上显示的元信息
    const [current] = r.latestVersionId
      ? await tx
          .select({ seq: resourceVersion.seq })
          .from(resourceVersion)
          .where(eq(resourceVersion.id, r.latestVersionId))
      : [];
    if (!current || v.seq > current.seq) {
      await tx
        .update(resource)
        .set({
          title: v.title,
          summary: v.summary,
          license: v.license,
          latestVersionId: v.id,
          status: r.status === "taken_down" ? "taken_down" : "listed",
          publishedAt: r.publishedAt ?? now,
          lastReleasedAt: now,
        })
        .where(eq(resource.id, r.id));
      await tx.delete(resourceTag).where(eq(resourceTag.resourceId, r.id));
      if (v.tags.length > 0) {
        await tx.insert(resourceTag).values(v.tags.map((tagKey) => ({ resourceId: r.id, tagKey })));
      }
    }
  }

  const listed = (...conditions: (SQL | undefined)[]) => and(eq(resource.status, "listed"), ...conditions);

  async function tagsOf(resourceIds: readonly string[]) {
    const map = new Map<string, string[]>();
    if (resourceIds.length === 0) return map;
    const rows = await db
      .select({ resourceId: resourceTag.resourceId, key: resourceTag.tagKey })
      .from(resourceTag)
      .innerJoin(tag, eq(tag.key, resourceTag.tagKey))
      .where(inArray(resourceTag.resourceId, [...resourceIds]))
      .orderBy(asc(tag.sort));
    for (const row of rows) map.set(row.resourceId, [...(map.get(row.resourceId) ?? []), row.key]);
    return map;
  }

  const cardColumns = {
    id: resource.id,
    kind: resource.kind,
    authorId: resource.authorId,
    name: resource.name,
    title: resource.title,
    summary: resource.summary,
    version: resourceVersion.version,
    downloadCount: resource.downloadCount,
    likeCount: resource.likeCount,
    lastReleasedAt: resource.lastReleasedAt,
  };

  type CardRow = Omit<ResourceCard, "tags" | "lastReleasedAt"> & { lastReleasedAt: Date | null };

  async function toCards(rows: CardRow[]): Promise<ResourceCard[]> {
    const tags = await tagsOf(rows.map((r) => r.id));
    return rows.map((r) => ({ ...r, lastReleasedAt: r.lastReleasedAt!, tags: tags.get(r.id) ?? [] }));
  }

  return {
    kinds,
    licenses: deps.licenses,

    /** 标签由组装入口声明，部署时同步：新的加上，改名的更新，代码里删掉的标签从数据库删除。 */
    async syncTags(defs: readonly TagDefinition[]) {
      await db.transaction(async (tx) => {
        for (const [sort, def] of defs.entries()) {
          await tx
            .insert(tag)
            .values({ key: def.key, label: def.label, kinds: [...(def.kinds ?? [])], sort })
            .onConflictDoUpdate({ target: tag.key, set: { label: def.label, kinds: [...(def.kinds ?? [])], sort } });
        }
        const keys = defs.map((d) => d.key);
        await tx.delete(tag).where(keys.length > 0 ? notInArray(tag.key, keys) : undefined);
      });
    },

    /** 全部标签；给出类型时只返回适用于该类型的 */
    async tags(kindKey?: string): Promise<TagDefinition[]> {
      return db
        .select({ key: tag.key, label: tag.label, kinds: tag.kinds })
        .from(tag)
        .where(kindKey ? sql`cardinality(${tag.kinds}) = 0 or ${kindKey} = any(${tag.kinds})` : undefined)
        .orderBy(asc(tag.sort));
    },

    /**
     * 提交一个新版本（资源不存在就先建）。校验过的文件和压缩包由发布流程准备好，这里只管记录。
     * 版本号必须比这个资源已有的所有版本都大。
     */
    async submitVersion(input: SubmitVersionInput): Promise<{ resourceId: string; versionId: string }> {
      const tags = await assertSubmittable(input);
      try {
        return await db.transaction(async (tx) => {
          let [r] = await tx
            .select({ id: resource.id, status: resource.status })
            .from(resource)
            .where(
              and(
                eq(resource.kind, input.kind),
                eq(resource.authorId, input.authorId),
                eq(resource.name, input.meta.name),
              ),
            )
            .for("update");
          if (r?.status === "taken_down") {
            throw new AppError("forbidden", "catalog.resource_taken_down", "这个资源已被下架，不能发布新版本");
          }
          if (!r) {
            [r] = await tx
              .insert(resource)
              .values({
                id: newId(),
                kind: input.kind,
                authorId: input.authorId,
                name: input.meta.name,
                title: input.meta.title,
                summary: input.meta.summary,
                license: input.license,
              })
              .returning({ id: resource.id, status: resource.status });
          }
          const resourceId = r!.id;

          const existing = await tx
            .select({ version: resourceVersion.version, seq: resourceVersion.seq })
            .from(resourceVersion)
            .where(eq(resourceVersion.resourceId, resourceId));
          const newest = existing
            .map((e) => e.version)
            .sort(compareVersions)
            .at(-1);
          if (newest && compareVersions(input.version, newest) <= 0) {
            throw invalid(`版本号要比已有的 ${newest} 大`);
          }

          const versionId = newId();
          await tx.insert(resourceVersion).values({
            id: versionId,
            resourceId,
            seq: Math.max(0, ...existing.map((e) => e.seq)) + 1,
            version: input.version,
            notes: input.notes,
            status: "pending_review",
            title: input.meta.title,
            summary: input.meta.summary,
            license: input.license,
            tags,
            payload: input.payload,
            submittedBy: input.submittedBy,
          });
          if (input.files.length > 0) {
            await tx.insert(versionFile).values(input.files.map((f) => ({ versionId, ...f })));
          }
          if (input.publish) await publishInTx(tx, versionId);
          return { resourceId, versionId };
        });
      } catch (error) {
        // 两个请求同时建同一个资源或同一个版本号
        if (uniqueViolation(error))
          throw new AppError("conflict", "catalog.conflict", "同名资源或版本刚刚被创建，请刷新后重试");
        throw error;
      }
    },

    /** 审核通过。 */
    async publishVersion(versionId: string): Promise<void> {
      await db.transaction((tx) => publishInTx(tx, versionId));
    },

    async list(query: ListQuery): Promise<{ items: ResourceCard[]; total: number; page: number; pageSize: number }> {
      const pageSize = Math.min(Math.max(1, query.pageSize ?? 24), MAX_PAGE_SIZE);
      const page = Math.max(1, Math.floor(query.page ?? 1));
      const q = query.q?.trim();
      const tags = [...new Set(query.tags ?? [])];
      const where = listed(
        query.kind ? eq(resource.kind, query.kind) : undefined,
        query.authorId ? eq(resource.authorId, query.authorId) : undefined,
        tags.length > 0
          ? inArray(
              resource.id,
              db
                .select({ id: resourceTag.resourceId })
                .from(resourceTag)
                .where(inArray(resourceTag.tagKey, tags))
                .groupBy(resourceTag.resourceId)
                .having(sql`count(distinct ${resourceTag.tagKey}) = ${tags.length}`),
            )
          : undefined,
        q
          ? sql`(${resource.name} || ' ' || ${resource.title} || ' ' || ${resource.summary}) ilike ${`%${escapeLike(q)}%`}`
          : undefined,
      );
      const order = {
        recent: [desc(resource.lastReleasedAt)],
        downloads: [desc(resource.downloadCount), desc(resource.lastReleasedAt)],
        likes: [desc(resource.likeCount), desc(resource.lastReleasedAt)],
      }[query.sort ?? "recent"];

      const [rows, [totalRow]] = await Promise.all([
        db
          .select(cardColumns)
          .from(resource)
          .innerJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
          .where(where)
          .orderBy(...order, asc(resource.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db.select({ total: count() }).from(resource).where(where),
      ]);
      return { items: await toCards(rows), total: totalRow?.total ?? 0, page, pageSize };
    },

    /** 公开资源的详情；不存在、未公开、被下架都返回 null。 */
    async find(kindKey: string, authorId: string, name: string): Promise<ResourceDetail | null> {
      const [row] = await db
        .select({ ...cardColumns, license: resource.license, publishedAt: resource.publishedAt })
        .from(resource)
        .innerJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
        .where(listed(eq(resource.kind, kindKey), eq(resource.authorId, authorId), eq(resource.name, name)));
      if (!row) return null;

      const versions = await db
        .select({
          id: resourceVersion.id,
          version: resourceVersion.version,
          notes: resourceVersion.notes,
          publishedAt: resourceVersion.publishedAt,
          payload: resourceVersion.payload,
        })
        .from(resourceVersion)
        .where(and(eq(resourceVersion.resourceId, row.id), eq(resourceVersion.status, "published")))
        .orderBy(desc(resourceVersion.seq));
      const latest = versions[0];

      let files: { path: string; size: number }[] = [];
      let readme: string | null = null;
      let readmePath: string | null = null;
      if (latest?.payload.delivery === "package") {
        readmePath = latest.payload.readmePath;
        const rows = await db
          .select({ path: versionFile.path, size: versionFile.size })
          .from(versionFile)
          .where(eq(versionFile.versionId, latest.id))
          .orderBy(asc(versionFile.path));
        files = rows;
        const [doc] = await db
          .select({ content: versionFile.content })
          .from(versionFile)
          .where(and(eq(versionFile.versionId, latest.id), eq(versionFile.path, latest.payload.readmePath)));
        readme = doc?.content ?? null;
      }

      const [card] = await toCards([row]);
      return {
        ...card!,
        license: row.license,
        publishedAt: row.publishedAt!,
        versions: versions.map((v) => ({ ...v, publishedAt: v.publishedAt! })),
        files,
        readmePath,
        readme,
      };
    },

    /** 公开版本里的一个文件，详情页预览用。 */
    async file(versionId: string, path: string): Promise<{ path: string; content: string } | null> {
      if (!isId(versionId)) return null;
      const [row] = await db
        .select({ path: versionFile.path, content: versionFile.content })
        .from(versionFile)
        .innerJoin(resourceVersion, eq(resourceVersion.id, versionFile.versionId))
        .innerJoin(resource, eq(resource.id, resourceVersion.resourceId))
        .where(
          and(
            eq(versionFile.versionId, versionId),
            eq(versionFile.path, path),
            eq(resourceVersion.status, "published"),
            eq(resource.status, "listed"),
          ),
        );
      return row ?? null;
    },

    /**
     * 下载一个公开版本的压缩包并计数。同一个访客（fingerprint，如 IP 的摘要）一天内重复下载只算一次。
     * 有 CDN 地址就跳转过去，没有就由应用转发内容。
     */
    async download(versionId: string, fingerprint: string): Promise<DownloadTarget | null> {
      if (!isId(versionId)) return null;
      const [row] = await db
        .select({
          resourceId: resource.id,
          name: resource.name,
          version: resourceVersion.version,
          payload: resourceVersion.payload,
        })
        .from(resourceVersion)
        .innerJoin(resource, eq(resource.id, resourceVersion.resourceId))
        .where(
          and(
            eq(resourceVersion.id, versionId),
            eq(resourceVersion.status, "published"),
            eq(resource.status, "listed"),
          ),
        );
      if (row?.payload.delivery !== "package") return null;

      const first =
        (await deps.store.increment(`catalog:dl:${versionId}:${fingerprint}`, DOWNLOAD_DEDUPE_SECONDS)) === 1;
      if (first) {
        await db
          .update(resource)
          .set({ downloadCount: sql`${resource.downloadCount} + 1` })
          .where(eq(resource.id, row.resourceId));
      }

      const { objectKey } = row.payload;
      const url = deps.storage.publicUrl(objectKey);
      if (url) return { type: "redirect", url };
      const object = await deps.storage.get(objectKey);
      if (!object) throw new Error(`对象存储里找不到 ${objectKey}`);
      return {
        type: "inline",
        body: object.body,
        contentType: object.contentType,
        fileName: `${row.name}-${row.version}.zip`,
      };
    },

    /** 资源包在对象存储里的位置，由发布流程生成。放在这里是为了让 key 的格式只有一个地方定义。 */
    packageObjectKey(resourceKey: { kind: string; authorId: string; name: string }, sha256: string) {
      return `catalog/packages/${resourceKey.kind}/${resourceKey.authorId}/${resourceKey.name}/${sha256}.zip`;
    },
  };
}

export type Catalog = ReturnType<typeof createCatalog>;
