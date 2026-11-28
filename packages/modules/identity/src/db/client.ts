import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

/**
 * identity 只认 drizzle 的通用 PostgreSQL 接口，不关心底层驱动（node-postgres、postgres.js……）。
 * 连接由组装入口创建后注入。
 */
// biome-ignore lint/suspicious/noExplicitAny: 不绑定具体的 schema 类型，各模块各自导入自己的表
export type Db = PgDatabase<PgQueryResultHKT, any>;

/** PostgreSQL 唯一约束冲突，返回约束名；不是唯一冲突返回 null。 */
export function uniqueViolation(error: unknown): string | null {
  // drizzle 会把驱动的错误包在 cause 里
  for (let e: unknown = error, depth = 0; e && depth < 3; e = (e as { cause?: unknown }).cause, depth++) {
    const pg = e as { code?: string; constraint?: string };
    if (pg.code === "23505") return pg.constraint ?? "unknown";
  }
  return null;
}
