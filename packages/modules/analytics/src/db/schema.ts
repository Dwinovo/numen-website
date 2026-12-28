/**
 * analytics 模块的表，全部在 PostgreSQL 的 `analytics` schema 里。
 * 每个指标每天每组维度一行，按东八区的日期累计。
 */
import { bigint, date, jsonb, pgSchema, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const analytics = pgSchema("analytics");

/** 维度：{ kind: "skill" }、{ mc: "1.21.1", loader: "fabric" }；没有维度是 {} */
export type Dimensions = Record<string, string>;

export const metricDaily = analytics.table(
  "metric_daily",
  {
    metric: text("metric").notNull(),
    /** 东八区的日期 */
    day: date("day", { mode: "string" }).notNull(),
    dimensions: jsonb("dimensions").$type<Dimensions>().notNull().default({}),
    value: bigint("value", { mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.metric, t.day, t.dimensions] })],
);

/**
 * 按天去重的指标（访客、登录人数）当天见过哪些值。只存摘要，不存原值（访客指纹本身就是 IP 的摘要）。
 * 过了当天就没用了，定时清掉
 */
export const metricUnique = analytics.table(
  "metric_unique",
  {
    metric: text("metric").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    dimensions: jsonb("dimensions").$type<Dimensions>().notNull().default({}),
    hash: text("hash").notNull(),
  },
  (t) => [primaryKey({ columns: [t.metric, t.day, t.dimensions, t.hash] })],
);

/** 已经计过的领域事件：发件箱可能重复投递，同一条事件只算一次。超过投递重试的时间就清掉 */
export const countedEvent = analytics.table("counted_event", {
  id: uuid("id").primaryKey(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
});
