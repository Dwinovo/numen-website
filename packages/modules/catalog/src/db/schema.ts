/**
 * catalog 模块的表，全部在 PostgreSQL 的 `catalog` schema 里。
 * 作者只存 identity 的用户 ID，不建外键；作者名由调用方向 identity 批量查。
 */
import { createdAt, outboxTable, updatedAt } from "@numen/db-kit";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { ResourceLink } from "../kinds/types";

export const catalog = pgSchema("catalog");

export const resourceStatus = ["draft", "listed", "taken_down"] as const;
export const versionStatus = ["pending_review", "published", "rejected", "withdrawn"] as const;

/** 数据库里的交付内容。单文件的字节数和摘要只存于 version_file。 */
export type VersionPayload =
  | { delivery: "package"; readmePath: string }
  | { delivery: "package"; objectKey: string; sha256: string; size: number; fileCount: number; readmePath: string }
  | { delivery: "link"; links: ResourceLink[] };

export const resource = catalog.table(
  "resource",
  {
    id: uuid("id").primaryKey(),
    /** 资源类型的 key，如 skill */
    kind: text("kind").notNull(),
    authorId: uuid("author_id").notNull(),
    /** 短名，由作者和类型定位 */
    name: text("name").notNull(),
    /** 可安装资源首投占名，首次拒绝或撤回释放，公开后永久保留。 */
    nameClaimedAt: timestamp("name_claimed_at", { withTimezone: true }),
    // 下面三项是最新公开版本的快照，审核中的新版本不影响线上显示
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    license: text("license").notNull(),
    /**
     * draft：还没有公开过的版本；listed：有公开版本，出现在列表里；taken_down：被管理员下架
     */
    status: text("status", { enum: resourceStatus }).notNull().default("draft"),
    /** 作者被封禁时为 true：资源整体不可见，解封后恢复。和 status 分开存，解封不会丢掉原来的状态 */
    authorHidden: boolean("author_hidden").notNull().default(false),
    latestVersionId: uuid("latest_version_id"),
    /** 第一次公开的时间 */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** 最近一次公开新版本的时间，「最新」排序用 */
    lastReleasedAt: timestamp("last_released_at", { withTimezone: true }),
    // 计数快照：下载数由本模块累加，点赞数以后由 engagement 回写
    downloadCount: bigint("download_count", { mode: "number" }).notNull().default(0),
    likeCount: bigint("like_count", { mode: "number" }).notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("resource_kind_author_name_key").on(t.kind, t.authorId, t.name),
    uniqueIndex("resource_install_name_key").on(t.kind, t.name).where(sql`${t.nameClaimedAt} is not null`),
    index("resource_author_idx").on(t.authorId),
    index("resource_listing_idx").on(t.kind, t.status, t.lastReleasedAt),
    // 搜索：短名、标题、简介做三元组索引，中文子串也能用上
    index("resource_search_idx").using(
      "gin",
      sql`(${t.name} || ' ' || ${t.title} || ' ' || ${t.summary}) gin_trgm_ops`,
    ),
  ],
);

export const resourceVersion = catalog.table(
  "resource_version",
  {
    id: uuid("id").primaryKey(),
    resourceId: uuid("resource_id")
      .notNull()
      .references(() => resource.id, { onDelete: "cascade" }),
    /** 同一资源内从 1 递增 */
    seq: integer("seq").notNull(),
    /** 显示用的版本号，如 1.2.0 */
    version: text("version").notNull(),
    notes: text("notes").notNull().default(""),
    status: text("status", { enum: versionStatus }).notNull(),
    /** 审核不通过、撤回的原因 */
    statusReason: text("status_reason"),
    // 元信息跟着版本走，审核通过时才复制到 resource 上
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    license: text("license").notNull(),
    payload: jsonb("payload").$type<VersionPayload>().notNull(),
    submittedBy: uuid("submitted_by"),
    createdAt: createdAt(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("resource_version_seq_key").on(t.resourceId, t.seq),
    uniqueIndex("resource_version_version_key").on(t.resourceId, t.version),
    index("resource_version_status_idx").on(t.status),
  ],
);

/** 版本里的文本文件，用于登录后的预览及单文件交付。 */
export const versionFile = catalog.table(
  "version_file",
  {
    versionId: uuid("version_id")
      .notNull()
      .references(() => resourceVersion.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    size: integer("size").notNull(),
    sha256: text("sha256").notNull(),
    content: text("content").notNull(),
  },
  (t) => [primaryKey({ columns: [t.versionId, t.path] })],
);

export const outbox = outboxTable(catalog);
