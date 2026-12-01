import { appendEvents, type Db, escapeLike, type Tx, uniqueViolation } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type Clock,
  type ContentInfo,
  type ContentProvider,
  createEvent,
  isId,
  newId,
  type ObjectStorage,
  systemClock,
  type TtlStore,
} from "@numen/kernel";
import { and, asc, count, desc, eq, inArray, notInArray, type SQL, sql } from "drizzle-orm";
import {
  outbox,
  resource,
  type resourceStatus,
  resourceTag,
  resourceVersion,
  tag,
  type VersionPayload,
  versionFile,
  type versionStatus,
} from "./db/schema";
import type { CatalogEvents } from "./events";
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
  /** 哪种互动算「点赞」：它的数量存进 likeCount，用于「点赞最多」排序和卡片展示。由组装入口配置 */
  likeReaction: string;
  clock?: Clock;
}

export interface VersionFileRecord {
  path: string;
  size: number;
  sha256: string;
  content: string;
}

/** 提交人就是调用时传入的 actor（系统导入时为空），这里不重复传 */
export interface SubmitVersionInput {
  kind: string;
  authorId: string;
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

export type ResourceStatus = (typeof resourceStatus)[number];
export type VersionStatus = (typeof versionStatus)[number];

/** 给审核员看的一个版本：全部元信息和文件内容，不论状态 */
export interface VersionForReview {
  versionId: string;
  resourceId: string;
  kind: string;
  authorId: string;
  name: string;
  version: string;
  notes: string;
  title: string;
  summary: string;
  license: string;
  tags: string[];
  status: VersionStatus;
  statusReason: string | null;
  submittedAt: Date;
  resourceStatus: ResourceStatus;
  payload: VersionPayload;
  files: { path: string; size: number; content: string }[];
}

/** 作者自己看的资源：所有状态，带上每个版本的审核结果 */
export interface OwnResource {
  id: string;
  kind: string;
  name: string;
  title: string;
  status: ResourceStatus;
  createdAt: Date;
  versions: {
    id: string;
    version: string;
    status: VersionStatus;
    statusReason: string | null;
    createdAt: Date;
    publishedAt: Date | null;
  }[];
}

/** 管理后台的资源列表：所有状态 */
export interface ResourceAdminRow {
  id: string;
  kind: string;
  authorId: string;
  name: string;
  title: string;
  status: ResourceStatus;
  authorHidden: boolean;
  version: string | null;
  downloadCount: number;
  createdAt: Date;
  lastReleasedAt: Date | null;
}

/** 指向一个资源需要的最少信息 */
export interface ResourceRef {
  id: string;
  kind: string;
  authorId: string;
  name: string;
  title: string;
}

export interface AdminListQuery {
  q?: string | undefined;
  status?: ResourceStatus | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type DownloadTarget =
  | { type: "redirect"; url: string }
  | { type: "inline"; body: Uint8Array; contentType: string; fileName: string };

type Event = { [K in keyof CatalogEvents]: { type: K; payload: CatalogEvents[K] } }[keyof CatalogEvents];

/** 一个资源最多几个标签 */
export const MAX_TAGS = 5;
const MAX_PAGE_SIZE = 48;
const DOWNLOAD_DEDUPE_SECONDS = 86400;

const versionNotFound = () => new AppError("not_found", "catalog.version_not_found", "版本不存在");

export function createCatalog(deps: CatalogDeps) {
  const { db, kinds } = deps;
  const clock = deps.clock ?? systemClock;

  const invalid = (message: string, details?: Record<string, unknown>) =>
    new AppError("invalid", "catalog.submission_invalid", message, details);

  /** 事件和数据同一个事务写进发件箱 */
  const emit = (tx: Tx, actor: Actor, ...events: Event[]) =>
    appendEvents(
      tx,
      outbox,
      events.map((e) => createEvent(e.type, e.payload, actor, clock.now())),
    );

  const pageOf = (query: { page?: number | undefined; pageSize?: number | undefined }, fallbackSize: number) => {
    const pageSize = Math.min(Math.max(1, query.pageSize ?? fallbackSize), MAX_PAGE_SIZE);
    const page = Math.max(1, Math.floor(query.page ?? 1));
    return { page, pageSize, offset: (page - 1) * pageSize };
  };

  /** 短名、标题、简介里包含关键词（和列表的三元组索引用同一个表达式） */
  const matches = (q: string) =>
    sql`(${resource.name} || ' ' || ${resource.title} || ' ' || ${resource.summary}) ilike ${`%${escapeLike(q)}%`}`;

  /**
   * 锁住一个待审核的版本，准备把它改成 target 状态。
   * 已经是 target 返回 null（重复处理同一件事不报错，事件重投时用得上）；其他状态抛 conflict。
   */
  async function lockPending(tx: Tx, versionId: string, target: VersionStatus) {
    const [v] = await tx.select().from(resourceVersion).where(eq(resourceVersion.id, versionId)).for("update");
    if (!v) throw versionNotFound();
    if (v.status === target) return null;
    if (v.status !== "pending_review") {
      throw new AppError("conflict", "catalog.version_not_pending", "这个版本不在待审核状态");
    }
    return v;
  }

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

  /** 把一个版本设为公开，并把它的元信息复制到资源上。已经公开过的不重复处理。 */
  async function publishInTx(tx: Tx, versionId: string, actor: Actor) {
    const pending = await lockPending(tx, versionId, "published");
    if (!pending) return;
    const now = clock.now();
    await tx
      .update(resourceVersion)
      .set({ status: "published", publishedAt: now, statusReason: null })
      .where(eq(resourceVersion.id, versionId));

    const [r] = await tx.select().from(resource).where(eq(resource.id, pending.resourceId)).for("update");
    if (!r) throw new Error("版本对应的资源不存在");
    // 审核顺序可能和提交顺序不同：只有比当前最新的更新，才替换线上显示的元信息
    const [current] = r.latestVersionId
      ? await tx
          .select({ seq: resourceVersion.seq })
          .from(resourceVersion)
          .where(eq(resourceVersion.id, r.latestVersionId))
      : [];
    if (!current || pending.seq > current.seq) {
      await tx
        .update(resource)
        .set({
          title: pending.title,
          summary: pending.summary,
          license: pending.license,
          latestVersionId: pending.id,
          status: r.status === "taken_down" ? "taken_down" : "listed",
          publishedAt: r.publishedAt ?? now,
          lastReleasedAt: now,
        })
        .where(eq(resource.id, r.id));
      await tx.delete(resourceTag).where(eq(resourceTag.resourceId, r.id));
      if (pending.tags.length > 0) {
        await tx.insert(resourceTag).values(pending.tags.map((tagKey) => ({ resourceId: r.id, tagKey })));
      }
    }
    await emit(tx, actor, {
      type: "catalog.version_published",
      payload: { versionId, resourceId: r.id, kind: r.kind, authorId: r.authorId, version: pending.version },
    });
  }

  /** 对外可见：已公开、没被下架、作者没被封禁 */
  const visible = and(eq(resource.status, "listed"), eq(resource.authorHidden, false));
  const listed = (...conditions: (SQL | undefined)[]) => and(visible, ...conditions);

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
    async submitVersion(input: SubmitVersionInput, actor: Actor): Promise<{ resourceId: string; versionId: string }> {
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
            .select({ version: resourceVersion.version, seq: resourceVersion.seq, status: resourceVersion.status })
            .from(resourceVersion)
            .where(eq(resourceVersion.resourceId, resourceId));
          if (existing.some((e) => e.status === "pending_review")) {
            throw new AppError(
              "conflict",
              "catalog.version_pending",
              "这个资源还有一个版本在审核，等它处理完或撤回后再提交",
            );
          }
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
            submittedBy: actor.userId,
          });
          if (input.files.length > 0) {
            await tx.insert(versionFile).values(input.files.map((f) => ({ versionId, ...f })));
          }
          await emit(tx, actor, {
            type: "catalog.version_submitted",
            payload: {
              versionId,
              resourceId,
              kind: input.kind,
              authorId: input.authorId,
              name: input.meta.name,
              version: input.version,
              title: input.meta.title,
              status: input.publish ? "published" : "pending_review",
            },
          });
          if (input.publish) await publishInTx(tx, versionId, actor);
          return { resourceId, versionId };
        });
      } catch (error) {
        // 两个请求同时建同一个资源或同一个版本号
        if (uniqueViolation(error))
          throw new AppError("conflict", "catalog.conflict", "同名资源或版本刚刚被创建，请刷新后重试");
        throw error;
      }
    },

    /** 审核通过。重复调用不报错。 */
    async publishVersion(versionId: string, actor: Actor): Promise<void> {
      await db.transaction((tx) => publishInTx(tx, versionId, actor));
    },

    /** 审核不通过，原因作者能看到。重复调用不报错。 */
    async rejectVersion(versionId: string, reason: string, actor: Actor): Promise<void> {
      await db.transaction(async (tx) => {
        const v = await lockPending(tx, versionId, "rejected");
        if (!v) return;
        await tx
          .update(resourceVersion)
          .set({ status: "rejected", statusReason: reason })
          .where(eq(resourceVersion.id, versionId));
        await emit(tx, actor, {
          type: "catalog.version_rejected",
          payload: { versionId, resourceId: v.resourceId, reason },
        });
      });
    },

    /** 作者撤回自己还在审核的版本。不是自己的版本当作不存在。 */
    async withdrawVersion(input: { versionId: string; authorId: string }, actor: Actor): Promise<void> {
      if (!isId(input.versionId)) throw versionNotFound();
      await db.transaction(async (tx) => {
        const [owner] = await tx
          .select({ authorId: resource.authorId })
          .from(resourceVersion)
          .innerJoin(resource, eq(resource.id, resourceVersion.resourceId))
          .where(eq(resourceVersion.id, input.versionId));
        if (owner?.authorId !== input.authorId) throw versionNotFound();
        const v = await lockPending(tx, input.versionId, "withdrawn");
        if (!v) return;
        await tx.update(resourceVersion).set({ status: "withdrawn" }).where(eq(resourceVersion.id, input.versionId));
        await emit(tx, actor, {
          type: "catalog.version_withdrawn",
          payload: { versionId: input.versionId, resourceId: v.resourceId },
        });
      });
    },

    /**
     * 资源作为站上的一条「内容」：审核模块的下架/恢复、封禁后隐藏、举报都经由这里，不直接改资源表。
     * 恢复时有公开过的版本就回到列表里，否则回到草稿。三个方法都幂等。
     */
    content: {
      async info(resourceId: string): Promise<ContentInfo | null> {
        if (!isId(resourceId)) return null;
        const [r] = await db
          .select({
            authorId: resource.authorId,
            title: resource.title,
            status: resource.status,
            authorHidden: resource.authorHidden,
          })
          .from(resource)
          .where(eq(resource.id, resourceId));
        if (!r) return null;
        return {
          ownerId: r.authorId,
          visible: r.status === "listed" && !r.authorHidden,
          summary: r.title,
          parent: null,
        };
      },

      async setTakenDown(resourceId: string, takenDown: boolean): Promise<void> {
        await db
          .update(resource)
          .set({
            status: takenDown
              ? "taken_down"
              : sql`case when ${resource.latestVersionId} is null then 'draft' else 'listed' end`,
          })
          .where(
            and(
              eq(resource.id, resourceId),
              takenDown ? sql`${resource.status} <> 'taken_down'` : eq(resource.status, "taken_down"),
            ),
          );
      },

      async setAuthorHidden(authorId: string, hidden: boolean): Promise<void> {
        await db.update(resource).set({ authorHidden: hidden }).where(eq(resource.authorId, authorId));
      },

      /** 资源只存点赞数（列表按它排「点赞最多」）；收藏数等其他互动由 engagement 自己数 */
      async setReactionCount(resourceId: string, kind: string, value: number): Promise<void> {
        if (kind !== deps.likeReaction || !isId(resourceId)) return;
        await db.update(resource).set({ likeCount: value }).where(eq(resource.id, resourceId));
      },
    } satisfies ContentProvider,

    /** 按 ID 取公开的资源卡片（收藏夹等），不公开的不返回 */
    async cardsByIds(ids: readonly string[]): Promise<Map<string, ResourceCard>> {
      const valid = [...new Set(ids)].filter(isId);
      if (valid.length === 0) return new Map();
      const rows = await db
        .select(cardColumns)
        .from(resource)
        .innerJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
        .where(listed(inArray(resource.id, valid)));
      return new Map((await toCards(rows)).map((c) => [c.id, c]));
    },

    async list(query: ListQuery): Promise<Page<ResourceCard>> {
      const { page, pageSize, offset } = pageOf(query, 24);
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
        q ? matches(q) : undefined,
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
          .offset(offset),
        db.select({ total: count() }).from(resource).where(where),
      ]);
      return { items: await toCards(rows), total: totalRow?.total ?? 0, page, pageSize };
    },

    /** 公开资源的详情；不存在、未公开、被下架、作者被封禁都返回 null。 */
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
            visible,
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
        .where(and(eq(resourceVersion.id, versionId), eq(resourceVersion.status, "published"), visible));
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

    /** 审核用：一个版本的全部内容，不论状态。不存在返回 null。 */
    async versionForReview(versionId: string): Promise<VersionForReview | null> {
      if (!isId(versionId)) return null;
      const [row] = await db
        .select({
          versionId: resourceVersion.id,
          resourceId: resource.id,
          kind: resource.kind,
          authorId: resource.authorId,
          name: resource.name,
          version: resourceVersion.version,
          notes: resourceVersion.notes,
          title: resourceVersion.title,
          summary: resourceVersion.summary,
          license: resourceVersion.license,
          tags: resourceVersion.tags,
          status: resourceVersion.status,
          statusReason: resourceVersion.statusReason,
          submittedAt: resourceVersion.createdAt,
          resourceStatus: resource.status,
          payload: resourceVersion.payload,
        })
        .from(resourceVersion)
        .innerJoin(resource, eq(resource.id, resourceVersion.resourceId))
        .where(eq(resourceVersion.id, versionId));
      if (!row) return null;
      const files = await db
        .select({ path: versionFile.path, size: versionFile.size, content: versionFile.content })
        .from(versionFile)
        .where(eq(versionFile.versionId, versionId))
        .orderBy(asc(versionFile.path));
      return { ...row, files };
    },

    /** 作者自己的全部资源和版本（含审核中、被拒、撤回的），最近动过的在前。 */
    async resourcesOfAuthor(authorId: string): Promise<OwnResource[]> {
      const resources = await db
        .select({
          id: resource.id,
          kind: resource.kind,
          name: resource.name,
          title: resource.title,
          status: resource.status,
          createdAt: resource.createdAt,
        })
        .from(resource)
        .where(eq(resource.authorId, authorId))
        .orderBy(desc(resource.updatedAt));
      if (resources.length === 0) return [];
      const versions = await db
        .select({
          id: resourceVersion.id,
          resourceId: resourceVersion.resourceId,
          version: resourceVersion.version,
          status: resourceVersion.status,
          statusReason: resourceVersion.statusReason,
          createdAt: resourceVersion.createdAt,
          publishedAt: resourceVersion.publishedAt,
        })
        .from(resourceVersion)
        .where(
          inArray(
            resourceVersion.resourceId,
            resources.map((r) => r.id),
          ),
        )
        .orderBy(desc(resourceVersion.seq));
      return resources.map((r) => ({
        ...r,
        versions: versions.filter((v) => v.resourceId === r.id).map(({ resourceId: _owner, ...v }) => v),
      }));
    },

    /** 管理后台：所有状态的资源，可按状态筛选、按短名和标题搜索。 */
    async listForAdmin(query: AdminListQuery): Promise<Page<ResourceAdminRow>> {
      const { page, pageSize, offset } = pageOf(query, 30);
      const q = query.q?.trim();
      const where = and(query.status ? eq(resource.status, query.status) : undefined, q ? matches(q) : undefined);
      const [items, [totalRow]] = await Promise.all([
        db
          .select({
            id: resource.id,
            kind: resource.kind,
            authorId: resource.authorId,
            name: resource.name,
            title: resource.title,
            status: resource.status,
            authorHidden: resource.authorHidden,
            version: resourceVersion.version,
            downloadCount: resource.downloadCount,
            createdAt: resource.createdAt,
            lastReleasedAt: resource.lastReleasedAt,
          })
          .from(resource)
          .leftJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
          .where(where)
          .orderBy(desc(resource.updatedAt), asc(resource.id))
          .limit(pageSize)
          .offset(offset),
        db.select({ total: count() }).from(resource).where(where),
      ]);
      return { items, total: totalRow?.total ?? 0, page, pageSize };
    },

    /** 按 ID 批量取资源的类型、作者和短名（后台拼链接用），不论状态 */
    async refsByIds(ids: readonly string[]): Promise<Map<string, ResourceRef>> {
      const valid = [...new Set(ids)].filter(isId);
      if (valid.length === 0) return new Map();
      const rows = await db
        .select({
          id: resource.id,
          kind: resource.kind,
          authorId: resource.authorId,
          name: resource.name,
          title: resource.title,
        })
        .from(resource)
        .where(inArray(resource.id, valid));
      return new Map(rows.map((r) => [r.id, r]));
    },

    /** 资源包在对象存储里的位置，由发布流程生成。放在这里是为了让 key 的格式只有一个地方定义。 */
    packageObjectKey(resourceKey: { kind: string; authorId: string; name: string }, sha256: string) {
      return `catalog/packages/${resourceKey.kind}/${resourceKey.authorId}/${resourceKey.name}/${sha256}.zip`;
    },
  };
}

export type Catalog = ReturnType<typeof createCatalog>;
