/**
 * notification 模块的表，在 PostgreSQL 的 `notification` schema 里。
 * 通知只存「种类 + 参数 + 关于哪条内容」，文字和链接在显示时按种类生成，改文案不用改旧数据。
 */
import { createdAt } from "@numen/db-kit";
import { index, jsonb, pgSchema, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const notification = pgSchema("notification");

export const inbox = notification.table(
  "inbox",
  {
    id: uuid("id").primaryKey(),
    recipientId: uuid("recipient_id").notNull(),
    /** 通知种类，如 version_approved，由组装入口的规则定义 */
    kind: text("kind").notNull(),
    params: jsonb("params").$type<Record<string, string>>().notNull(),
    /** 关于哪条内容（用来生成链接），没有就是空 */
    subjectType: text("subject_type"),
    subjectId: uuid("subject_id"),
    /** 由哪个事件产生：同一事件重投时不重复通知 */
    sourceEventId: uuid("source_event_id").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("inbox_source_key").on(t.sourceEventId, t.recipientId, t.kind),
    index("inbox_recipient_idx").on(t.recipientId, t.createdAt),
  ],
);
