/**
 * moderation 模块的表，全部在 PostgreSQL 的 `moderation` schema 里。
 * 资源、版本、作者都只存对方模块的 ID，不建外键。
 */
import { createdAt, outboxTable, updatedAt } from "@numen/db-kit";
import { sql } from "drizzle-orm";
import { boolean, index, pgSchema, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const moderation = pgSchema("moderation");

/**
 * screening：自动检查中；pending：等人工审核；approved / rejected：有结论了；withdrawn：作者撤回
 */
export const caseStatus = ["screening", "pending", "approved", "rejected", "withdrawn"] as const;
export const verdicts = ["pass", "flag", "reject"] as const;

/** 一个版本的审核。提交时的标题、版本号等抄一份，队列不用再去问 catalog */
export const reviewCase = moderation.table(
  "review_case",
  {
    id: uuid("id").primaryKey(),
    versionId: uuid("version_id").notNull(),
    resourceId: uuid("resource_id").notNull(),
    kind: text("kind").notNull(),
    authorId: uuid("author_id").notNull(),
    name: text("name").notNull(),
    version: text("version").notNull(),
    title: text("title").notNull(),
    status: text("status", { enum: caseStatus }).notNull().default("screening"),
    /** 有自动检查标记了需要重点看 */
    flagged: boolean("flagged").notNull().default(false),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** 人工审核的审核员；自动检查拒绝的为空 */
    decidedBy: uuid("decided_by"),
    /** 拒绝原因，作者能看到 */
    reason: text("reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("review_case_version_key").on(t.versionId),
    index("review_case_queue_idx").on(t.status, t.submittedAt),
    index("review_case_resource_idx").on(t.resourceId),
  ],
);

/** 审核记录：每一步（每个自动检查器、人工审核）一条 */
export const reviewRecord = moderation.table(
  "review_record",
  {
    id: uuid("id").primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => reviewCase.id, { onDelete: "cascade" }),
    /** 检查器的 key，人工审核是 human */
    step: text("step").notNull(),
    verdict: text("verdict", { enum: verdicts }).notNull(),
    reasons: text("reasons").array().notNull().default(sql`'{}'::text[]`),
    actorId: uuid("actor_id"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("review_record_case_step_key").on(t.caseId, t.step)],
);

/** 下架和恢复的记录。对象是任意一种内容（资源、评论……），用类型 + ID 指代 */
export const sanction = moderation.table(
  "sanction",
  {
    id: uuid("id").primaryKey(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    action: text("action", { enum: ["takedown", "restore"] }).notNull(),
    reason: text("reason").notNull(),
    actorId: uuid("actor_id"),
    createdAt: createdAt(),
  },
  (t) => [index("sanction_target_idx").on(t.targetType, t.targetId, t.createdAt)],
);

export const reportStatus = ["open", "upheld", "dismissed"] as const;

/**
 * 举报：一人对一条内容同时只能有一条待处理的举报。同一条内容的多条举报在队列里合并显示、一次处理完。
 */
export const report = moderation.table(
  "report",
  {
    id: uuid("id").primaryKey(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    reporterId: uuid("reporter_id").notNull(),
    /** 举报原因的 key，可选项由组装入口配置 */
    reason: text("reason").notNull(),
    detail: text("detail").notNull().default(""),
    /** open：待处理；upheld：成立（内容已下架）；dismissed：驳回 */
    status: text("status", { enum: reportStatus }).notNull().default("open"),
    createdAt: createdAt(),
    handledBy: uuid("handled_by"),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    /** 处理说明 */
    note: text("note"),
  },
  (t) => [
    uniqueIndex("report_open_key").on(t.targetType, t.targetId, t.reporterId).where(sql`${t.status} = 'open'`),
    index("report_target_idx").on(t.targetType, t.targetId),
    index("report_status_idx").on(t.status, t.createdAt),
  ],
);

export const outbox = outboxTable(moderation);
