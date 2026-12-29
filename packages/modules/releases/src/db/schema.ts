/**
 * releases 模块的表，全部在 PostgreSQL 的 `releases` schema 里。
 * 一次发版 = 一个 MC 版本上的一个版本号的一个渠道（模组仓库一条分支一个 MC 版本，各自发版），
 * 实时构建是一个 MC 版本上的一个提交；每个加载器一个 jar。
 */
import { createdAt, outboxTable } from "@numen/db-kit";
import { bigint, pgSchema, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const releases = pgSchema("releases");

/** 正式渠道：一个版本号在一个渠道发一次，越稳定越靠前 */
export const RELEASE_CHANNELS = ["release", "beta", "alpha"] as const;
/** 构建渠道（实时构建）：每个提交一份，只留最近几次，不算「最新版本」（ADR releases 0004） */
export const BUILD_CHANNELS = ["dev"] as const;
export const CHANNELS = [...RELEASE_CHANNELS, ...BUILD_CHANNELS] as const;
export type ReleaseChannel = (typeof RELEASE_CHANNELS)[number];
export type BuildChannel = (typeof BUILD_CHANNELS)[number];
export type Channel = (typeof CHANNELS)[number];

export const isBuildChannel = (channel: string): channel is BuildChannel =>
  (BUILD_CHANNELS as readonly string[]).includes(channel);

export const release = releases.table(
  "release",
  {
    id: uuid("id").primaryKey(),
    /** Minecraft 版本，如 1.21.1、26.4.1 */
    mc: text("mc").notNull(),
    /** 版本号，不带渠道，如 0.1.8 */
    version: text("version").notNull(),
    channel: text("channel", { enum: CHANNELS }).notNull(),
    /**
     * 发布版本号，一个 MC 版本里唯一：正式版 0.1.8，预发布 0.1.8-beta，实时构建 0.1.8-dev+f255b6ef3（带提交号前 9 位）。
     * 由版本号、渠道、提交算出来（releaseLabel），存下来是为了按它查和保证唯一
     */
    label: text("label").notNull(),
    /** 构建所用的提交（40 位） */
    commit: text("commit").notNull(),
    /** 更新日志：正式渠道是 Markdown 原文（模组发版流程生成），构建渠道是提交标题（纯文本） */
    changelog: text("changelog").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    /** 撤回后下载页不再列出，文件也删掉；同一个版本不能再发 */
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    withdrawReason: text("withdraw_reason"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("release_label_uniq").on(t.mc, t.label)],
);

export const releaseFile = releases.table(
  "release_file",
  {
    releaseId: uuid("release_id")
      .notNull()
      .references(() => release.id, { onDelete: "cascade" }),
    /** 加载器，如 neoforge、fabric、forge：照模组仓库 build/release/ 下的目录名，不在这里列举 */
    loader: text("loader").notNull(),
    /** 下载时保存成的文件名，如 numen-neoforge-1.21.1-0.1.8-beta.jar */
    name: text("name").notNull(),
    objectKey: text("object_key").notNull(),
    /** 大小和哈希是网站读回文件后自己算的，不是上传方报的 */
    size: bigint("size", { mode: "number" }).notNull(),
    sha256: text("sha256").notNull(),
  },
  (t) => [primaryKey({ columns: [t.releaseId, t.loader] }), uniqueIndex("release_file_key_uniq").on(t.objectKey)],
);

export const outbox = outboxTable(releases);
