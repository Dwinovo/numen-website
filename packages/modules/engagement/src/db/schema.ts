/**
 * engagement 模块的表，全部在 PostgreSQL 的 `engagement` schema 里。
 * 评论挂在哪条内容下用「类型 + ID」指代，不建跨模块外键。
 */
import { createdAt, outboxTable, updatedAt } from "@numen/db-kit";
import { type AnyPgColumn, boolean, index, pgSchema, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const engagement = pgSchema("engagement");

/** visible：正常显示；deleted：作者或管理员删了；taken_down：举报成立被下架 */
export const commentStatus = ["visible", "deleted", "taken_down"] as const;

export const comment = engagement.table(
  "comment",
  {
    id: uuid("id").primaryKey(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    authorId: uuid("author_id").notNull(),
    /** 属于哪条顶层评论。只有两层：回复的回复也挂在顶层评论下 */
    parentId: uuid("parent_id").references((): AnyPgColumn => comment.id, { onDelete: "cascade" }),
    /** 直接回复的是哪条评论（顶层评论或它下面的某条回复），用来显示「回复 @谁」和通知被回复的人 */
    replyToId: uuid("reply_to_id").references((): AnyPgColumn => comment.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    status: text("status", { enum: commentStatus }).notNull().default("visible"),
    /** 作者被封禁时为 true，解封后恢复；和 status 分开存 */
    authorHidden: boolean("author_hidden").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("comment_target_idx").on(t.targetType, t.targetId, t.createdAt),
    index("comment_parent_idx").on(t.parentId),
    index("comment_author_idx").on(t.authorId),
  ],
);

/**
 * 互动（点赞、收藏……）：某人对某条内容做了某种操作。种类由组装入口配置，这里只存字符串。
 * 同一人对同一内容同一种互动只有一行，取消就删掉。
 */
export const reaction = engagement.table(
  "reaction",
  {
    kind: text("kind").notNull(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    userId: uuid("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.targetType, t.targetId, t.userId] }),
    // 某人的收藏夹，最近的在前
    index("reaction_user_idx").on(t.userId, t.kind, t.createdAt),
  ],
);

export const outbox = outboxTable(engagement);
