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
  type UsageCounter,
} from "@numen/kernel";
import { and, asc, count, desc, eq, inArray, isNull, lte, type SQL, sql } from "drizzle-orm";
import {
  outbox,
  resource,
  type resourceStatus,
  resourceVersion,
  type VersionPayload,
  versionFile,
  type versionStatus,
} from "./db/schema";
import type { CatalogEvents } from "./events";
import { markdownNameProblem, originalText } from "./kinds/package";
import type { KindRegistry } from "./kinds/registry";
import type { ResourceLink, ResourceMeta } from "./kinds/types";
import { catalogMetrics } from "./metrics";
import { compareVersions } from "./semver";
import { checkVersion, type License } from "./submission";

export interface CatalogDeps {
  db: Db;
  kinds: KindRegistry;
  store: TtlStore;
  storage: ObjectStorage;
  licenses: readonly License[];
  /** 哪种互动算「点赞」：它的数量存进 likeCount，用于「点赞最多」排序和卡片展示。由组装入口配置 */
  likeReaction: string;
  /** 下载计数（指标 catalog.downloads） */
  usage: UsageCounter;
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
  version: string;
  latestVersionId: string;
  /** 只有 Markdown 单文件交付使用原始文件名。 */
  fileName: string | null;
  downloadCount: number;
  likeCount: number;
  lastReleasedAt: Date;
}

export interface VersionSummary {
  id: string;
  version: string;
  notes: string;
  publishedAt: Date;
  /** 交付元数据始终对应实际下载，不能包含存储地址。 */
  payload:
    | { delivery: "package"; readmePath: string; sha256: string; size: number; fileCount: number }
    | Extract<VersionPayload, { delivery: "link" }>;
}

export interface ResourceDetail extends ResourceCard {
  license: string;
  publishedAt: Date;
  versions: VersionSummary[];
  /** 最新版本的文件清单（外链类资源为空） */
  files: Pick<VersionFileRecord, "path" | "size" | "sha256">[];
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
  /** 当前公开版本的安装文件名。最近一次提交可能尚未通过审核。 */
  liveFileName: string | null;
  status: ResourceStatus;
  createdAt: Date;
  downloadCount: number;
  likeCount: number;
  /** 最新的在前 */
  versions: {
    id: string;
    version: string;
    status: VersionStatus;
    statusReason: string | null;
    createdAt: Date;
    publishedAt: Date | null;
  }[];
  /** 现在不能提交新版本的原因（有版本在审核、被下架）；能提交时为 null */
  blocked: string | null;
}

/**
 * 作者发新版本时看的一个资源：最近一次提交的内容（不论审核结果）。
 * 新版本号要比它大，表单从它带出显示名、简介、许可证和链接，文件和它比较。
 */
export interface OwnResourceDetail {
  id: string;
  kind: string;
  name: string;
  status: ResourceStatus;
  downloadCount: number;
  likeCount: number;
  /** 线上正在显示的版本号；从没公开过为 null */
  liveVersion: string | null;
  latest: {
    version: string;
    status: VersionStatus;
    title: string;
    summary: string;
    license: string;
    /** 文件包类资源的文件清单（sha256 是解码后文本的 UTF-8 字节的摘要） */
    files: { path: string; size: number; sha256: string }[];
    /** 外链类资源的链接 */
    links: ResourceLink[];
  };
  blocked: string | null;
}

/** 一个作者公开资源的合计（主页上的数据） */
export interface AuthorStats {
  resources: number;
  downloads: number;
  likes: number;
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
  likeCount: number;
  createdAt: Date;
  updatedAt: Date;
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

/** 管理后台资源列表的排序：最近更新、最近创建、下载最多、点赞最多 */
export const ADMIN_SORTS = ["updated", "created", "downloads", "likes"] as const;
export type AdminSort = (typeof ADMIN_SORTS)[number];

export interface AdminListQuery {
  q?: string | undefined;
  status?: ResourceStatus | undefined;
  kind?: string | undefined;
  sort?: AdminSort | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

/** 每种资源的数量和累计下载（数据看板） */
export interface KindStats {
  kind: string;
  /** 所有状态 */
  total: number;
  /** 公开列出的 */
  listed: number;
  downloads: number;
  likes: number;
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

const MAX_PAGE_SIZE = 48;
const DOWNLOAD_DEDUPE_SECONDS = 86400;

const versionNotFound = () => new AppError("not_found", "catalog.version_not_found", "版本不存在");

/**
 * 现在能不能给一个资源提交新版本；不能时给出原因。提交时拦截和「我的发布」、发布表单上的提示用的是这同一条规则。
 */
function submissionBlock(status: ResourceStatus, versions: readonly { status: VersionStatus }[]): AppError | null {
  if (status === "taken_down") {
    return new AppError("forbidden", "catalog.resource_taken_down", "这个资源已被下架，不能发布新版本");
  }
  if (versions.some((v) => v.status === "pending_review")) {
    return new AppError("conflict", "catalog.version_pending", "这个资源还有一个版本在审核，等它处理完或撤回后再提交");
  }
  return null;
}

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

  function assertSubmittable(input: SubmitVersionInput) {
    const kind = kinds.get(input.kind);
    if (kind.delivery !== input.payload.delivery) throw new Error(`${kind.key} 的交付方式是 ${kind.delivery}`);
    if (input.payload.delivery === "package" && isSingleFile(input.kind)) {
      const name = originalName(input.payload.readmePath);
      if (input.files.length !== 1 || input.files[0]?.path !== name) throw new Error("单文件版本的主文件和清单不一致");
    }
    if (!deps.licenses.some((l) => l.key === input.license)) throw invalid("不支持这个许可证");
    const version = checkVersion(input.version, null);
    if (version) throw invalid(version.message, { problems: [version] });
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
    }
    await emit(tx, actor, {
      type: "catalog.version_published",
      payload: { versionId, resourceId: r.id, kind: r.kind, authorId: r.authorId, version: pending.version },
    });
  }

  /** 对外可见：已公开、没被下架、作者没被封禁 */
  const visible = and(eq(resource.status, "listed"), eq(resource.authorHidden, false));
  const listed = (...conditions: (SQL | undefined)[]) => and(visible, ...conditions);

  function isSingleFile(key: string) {
    const kind = kinds.get(key);
    return kind.delivery === "package" && kind.install.format === "markdown";
  }

  function originalName(path: string | null): string {
    if (!path || markdownNameProblem(path)) throw new Error("单文件版本缺少合法的原始文件名");
    return path;
  }

  const mainPath = sql<string | null>`${resourceVersion.payload}->>'readmePath'`;
  // 驱动解码 text 列时可能丢掉开头的 BOM。以 UTF-8 字节读取，只有预览和审核需要解码。
  const fileBytes = sql<Uint8Array>`convert_to(${versionFile.content}, 'UTF8')`;
  const fileText = sql`${fileBytes}`.mapWith(originalText);
  const cardColumns = {
    id: resource.id,
    kind: resource.kind,
    authorId: resource.authorId,
    name: resource.name,
    title: resource.title,
    summary: resource.summary,
    version: resourceVersion.version,
    latestVersionId: resourceVersion.id,
    mainPath,
    downloadCount: resource.downloadCount,
    likeCount: resource.likeCount,
    lastReleasedAt: resource.lastReleasedAt,
  };

  type CardRow = Omit<ResourceCard, "lastReleasedAt" | "fileName"> & {
    lastReleasedAt: Date | null;
    mainPath: string | null;
  };

  /** 列出来的都是公开过的资源，一定有最后发布时间 */
  const toCards = (rows: CardRow[]): ResourceCard[] =>
    rows.map(({ mainPath, ...r }) => ({
      ...r,
      lastReleasedAt: r.lastReleasedAt!,
      fileName: isSingleFile(r.kind) ? originalName(mainPath) : null,
    }));

  async function releaseUnpublishedName(tx: Tx, id: string) {
    await tx
      .update(resource)
      .set({ nameClaimedAt: null })
      .where(and(eq(resource.id, id), isNull(resource.publishedAt)));
  }

  /** 先固定最新版本及其序号，期间即使有新版公开，卡片、清单和历史也属于同一快照。 */
  async function detail(...conditions: SQL[]): Promise<ResourceDetail | null> {
    const [row] = await db
      .select({
        ...cardColumns,
        license: resource.license,
        publishedAt: resource.publishedAt,
        seq: resourceVersion.seq,
      })
      .from(resource)
      .innerJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
      .where(listed(...conditions));
    if (!row) return null;
    const { seq, license, publishedAt, ...card } = row;
    const single = isSingleFile(row.kind);
    const [versions, files] = await Promise.all([
      db
        .select({
          id: resourceVersion.id,
          version: resourceVersion.version,
          notes: resourceVersion.notes,
          publishedAt: resourceVersion.publishedAt,
          payload: resourceVersion.payload,
          size: versionFile.size,
          sha256: versionFile.sha256,
        })
        .from(resourceVersion)
        .leftJoin(versionFile, and(eq(versionFile.versionId, resourceVersion.id), eq(versionFile.path, mainPath)))
        .where(
          and(
            eq(resourceVersion.resourceId, row.id),
            eq(resourceVersion.status, "published"),
            lte(resourceVersion.seq, seq),
          ),
        )
        .orderBy(desc(resourceVersion.seq)),
      db
        .select({ path: versionFile.path, size: versionFile.size, sha256: versionFile.sha256 })
        .from(versionFile)
        .where(eq(versionFile.versionId, row.latestVersionId))
        .orderBy(asc(versionFile.path)),
    ]);
    return {
      ...toCards([card])[0]!,
      license,
      publishedAt: publishedAt!,
      files,
      versions: versions.map(({ payload, size, sha256, publishedAt, ...v }): VersionSummary => {
        const version = { ...v, publishedAt: publishedAt! };
        if (payload.delivery === "link") return { ...version, payload };
        const { delivery, readmePath } = payload;
        // 历史版本可能仍有 ZIP，单文件交付只认主文件。
        if (single) {
          if (size === null || !sha256) throw new Error("单文件版本缺少文件");
          return { ...version, payload: { delivery, readmePath, size, sha256, fileCount: 1 } };
        }
        if (!("objectKey" in payload)) throw new Error("压缩包缺少存储地址");
        const { objectKey: _, ...metadata } = payload;
        return { ...version, payload: metadata };
      }),
    };
  }

  return {
    kinds,
    licenses: deps.licenses,

    /**
     * 提交一个新版本（资源不存在就先建）。校验过的文件和压缩包由发布流程准备好，这里只管记录。
     * 版本号必须比这个资源已有的所有版本都大。
     */
    async submitVersion(input: SubmitVersionInput, actor: Actor): Promise<{ resourceId: string; versionId: string }> {
      assertSubmittable(input);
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

          if (input.payload.delivery === "package") {
            await tx
              .update(resource)
              .set({ nameClaimedAt: clock.now() })
              .where(and(eq(resource.id, resourceId), isNull(resource.nameClaimedAt)));
          }
          const existing = await tx
            .select({ version: resourceVersion.version, seq: resourceVersion.seq, status: resourceVersion.status })
            .from(resourceVersion)
            .where(eq(resourceVersion.resourceId, resourceId));
          const block = submissionBlock(r!.status, existing);
          if (block) throw block;
          const newest =
            existing
              .map((e) => e.version)
              .sort(compareVersions)
              .at(-1) ?? null;
          const version = checkVersion(input.version, newest);
          if (version) throw invalid(version.message, { problems: [version] });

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
        const constraint = uniqueViolation(error);
        if (constraint === "resource_install_name_key")
          throw new AppError("conflict", "catalog.name_taken", "这个短名已被同类资源占用，请换一个短名");
        if (constraint) throw new AppError("conflict", "catalog.conflict", "同名资源或版本刚刚被创建，请刷新后重试");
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
        await releaseUnpublishedName(tx, v.resourceId);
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
        await releaseUnpublishedName(tx, v.resourceId);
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
      return new Map(toCards(rows).map((c) => [c.id, c]));
    },

    async list(query: ListQuery): Promise<Page<ResourceCard>> {
      const { page, pageSize, offset } = pageOf(query, 24);
      const q = query.q?.trim();
      const where = listed(
        query.kind ? eq(resource.kind, query.kind) : undefined,
        query.authorId ? eq(resource.authorId, query.authorId) : undefined,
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
      return { items: toCards(rows), total: totalRow?.total ?? 0, page, pageSize };
    },

    find(kindKey: string, authorId: string, name: string) {
      return detail(eq(resource.kind, kindKey), eq(resource.authorId, authorId), eq(resource.name, name));
    },

    async findById(id: string) {
      return isId(id) ? detail(eq(resource.id, id)) : null;
    },

    /** 公开版本里的一个文件，详情页预览用。 */
    async file(versionId: string, path: string): Promise<{ path: string; content: string } | null> {
      if (!isId(versionId)) return null;
      const [row] = await db
        .select({ path: versionFile.path, content: fileText })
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
     * 下载一个公开版本并计数。同一个访客（fingerprint，如 IP 的摘要）一天内重复下载只算一次。
     * 有 CDN 地址就跳转过去，没有就由应用转发内容。
     */
    async download(versionId: string, fingerprint: string, resourceId?: string): Promise<DownloadTarget | null> {
      if (!isId(versionId) || (resourceId !== undefined && !isId(resourceId))) return null;
      const [row] = await db
        .select({
          resourceId: resource.id,
          kind: resource.kind,
          name: resource.name,
          version: resourceVersion.version,
          payload: resourceVersion.payload,
        })
        .from(resourceVersion)
        .innerJoin(resource, eq(resource.id, resourceVersion.resourceId))
        .where(
          listed(
            eq(resourceVersion.id, versionId),
            eq(resourceVersion.status, "published"),
            resourceId ? eq(resource.id, resourceId) : undefined,
          ),
        );
      if (!row) return null;
      const kind = kinds.get(row.kind);
      if (row.payload.delivery !== "package" || kind.delivery !== "package")
        throw new AppError("forbidden", "catalog.not_downloadable", "外链资源请前往发布页下载");
      let target: DownloadTarget;
      if (kind.install.format === "markdown") {
        const [file] = await db
          .select({ body: fileBytes })
          .from(versionFile)
          .where(and(eq(versionFile.versionId, versionId), eq(versionFile.path, row.payload.readmePath)));
        if (!file) throw new Error("单文件版本缺少文件");
        target = {
          type: "inline",
          body: file.body,
          contentType: "text/markdown; charset=utf-8",
          fileName: originalName(row.payload.readmePath),
        };
      } else {
        if (!("objectKey" in row.payload)) throw new Error("压缩包缺少存储地址");
        const { objectKey } = row.payload;
        const url = deps.storage.publicUrl(objectKey);
        if (url) target = { type: "redirect", url };
        else {
          const object = await deps.storage.get(objectKey);
          if (!object) throw new AppError("unavailable", "catalog.file_unavailable", "资源文件暂时不可用");
          target = {
            type: "inline",
            body: object.body,
            contentType: object.contentType,
            fileName: `${row.name}-${row.version}.zip`,
          };
        }
      }

      const first =
        (await deps.store.increment(`catalog:dl:${versionId}:${fingerprint}`, DOWNLOAD_DEDUPE_SECONDS)) === 1;
      if (first) {
        await db
          .update(resource)
          .set({ downloadCount: sql`${resource.downloadCount} + 1` })
          .where(eq(resource.id, row.resourceId));
        await deps.usage.count(catalogMetrics.downloads.key, { dimensions: { kind: row.kind } });
      }

      return target;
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
        .select({ path: versionFile.path, size: versionFile.size, content: fileText })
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
          mainPath,
          latestVersionId: resource.latestVersionId,
          status: resource.status,
          createdAt: resource.createdAt,
          downloadCount: resource.downloadCount,
          likeCount: resource.likeCount,
        })
        .from(resource)
        .leftJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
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
      return resources.map(({ mainPath, latestVersionId, ...r }) => {
        const own = versions.filter((v) => v.resourceId === r.id).map(({ resourceId: _owner, ...v }) => v);
        const liveFileName = latestVersionId && isSingleFile(r.kind) ? originalName(mainPath) : null;
        return { ...r, liveFileName, versions: own, blocked: submissionBlock(r.status, own)?.message ?? null };
      });
    },

    /** 作者自己的一个资源（不论状态），发新版本用。不存在返回 null。 */
    async ownResource(authorId: string, kindKey: string, name: string): Promise<OwnResourceDetail | null> {
      const [r] = await db
        .select({
          id: resource.id,
          kind: resource.kind,
          name: resource.name,
          status: resource.status,
          downloadCount: resource.downloadCount,
          likeCount: resource.likeCount,
          liveVersion: resourceVersion.version,
        })
        .from(resource)
        .leftJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
        .where(and(eq(resource.authorId, authorId), eq(resource.kind, kindKey), eq(resource.name, name)));
      if (!r) return null;
      const versions = await db
        .select({
          id: resourceVersion.id,
          version: resourceVersion.version,
          status: resourceVersion.status,
          title: resourceVersion.title,
          summary: resourceVersion.summary,
          license: resourceVersion.license,
          payload: resourceVersion.payload,
        })
        .from(resourceVersion)
        .where(eq(resourceVersion.resourceId, r.id))
        .orderBy(desc(resourceVersion.seq));
      const latest = versions[0];
      if (!latest) throw new Error(`资源 ${r.id} 没有版本`);
      const files = await db
        .select({ path: versionFile.path, size: versionFile.size, sha256: versionFile.sha256 })
        .from(versionFile)
        .where(eq(versionFile.versionId, latest.id))
        .orderBy(asc(versionFile.path));
      const { id: _id, payload, ...rest } = latest;
      return {
        ...r,
        latest: { ...rest, files, links: payload.delivery === "link" ? payload.links : [] },
        blocked: submissionBlock(r.status, versions)?.message ?? null,
      };
    },

    /** 作者对外可见的资源有几个、一共被下载和点赞多少次 */
    async authorStats(authorId: string): Promise<AuthorStats> {
      const [row] = await db
        .select({
          resources: count(),
          downloads: sql<number>`coalesce(sum(${resource.downloadCount}), 0)`.mapWith(Number),
          likes: sql<number>`coalesce(sum(${resource.likeCount}), 0)`.mapWith(Number),
        })
        .from(resource)
        .where(listed(eq(resource.authorId, authorId)));
      return row ?? { resources: 0, downloads: 0, likes: 0 };
    },

    /** 管理后台：所有状态的资源，可按状态、类型筛选，按短名和标题搜索，按更新、创建时间或下载、点赞排序。 */
    async listForAdmin(query: AdminListQuery): Promise<Page<ResourceAdminRow>> {
      const { page, pageSize, offset } = pageOf(query, 30);
      const q = query.q?.trim();
      const where = and(
        query.status ? eq(resource.status, query.status) : undefined,
        query.kind ? eq(resource.kind, query.kind) : undefined,
        q ? matches(q) : undefined,
      );
      const order = {
        updated: [desc(resource.updatedAt)],
        created: [desc(resource.createdAt)],
        downloads: [desc(resource.downloadCount), desc(resource.updatedAt)],
        likes: [desc(resource.likeCount), desc(resource.updatedAt)],
      }[query.sort ?? "updated"];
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
            likeCount: resource.likeCount,
            createdAt: resource.createdAt,
            updatedAt: resource.updatedAt,
            lastReleasedAt: resource.lastReleasedAt,
          })
          .from(resource)
          .leftJoin(resourceVersion, eq(resourceVersion.id, resource.latestVersionId))
          .where(where)
          .orderBy(...order, asc(resource.id))
          .limit(pageSize)
          .offset(offset),
        db.select({ total: count() }).from(resource).where(where),
      ]);
      return { items, total: totalRow?.total ?? 0, page, pageSize };
    },

    /** 数据看板：每种资源有多少、公开了多少、累计下载和点赞 */
    async stats(): Promise<KindStats[]> {
      const rows = await db
        .select({
          kind: resource.kind,
          total: count(),
          listed: sql<number>`count(*) filter (where ${resource.status} = 'listed' and not ${resource.authorHidden})`,
          downloads: sql<number>`coalesce(sum(${resource.downloadCount}), 0)::bigint`,
          likes: sql<number>`coalesce(sum(${resource.likeCount}), 0)::bigint`,
        })
        .from(resource)
        .groupBy(resource.kind);
      return rows.map((r) => ({
        ...r,
        listed: Number(r.listed),
        downloads: Number(r.downloads),
        likes: Number(r.likes),
      }));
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
