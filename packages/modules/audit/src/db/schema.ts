/**
 * audit 模块的表：操作日志。由事件生成，一条事件一行，按事件 ID 去重。
 * 合规要求至少保存 6 个月，现在不自动清理。
 */
import { createdAt } from "@numen/db-kit";
import { index, integer, jsonb, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const audit = pgSchema("audit");

export const auditLog = audit.table(
  "audit_log",
  {
    /** 就是事件 ID */
    id: uuid("id").primaryKey(),
    type: text("type").notNull(),
    /** 系统操作为空 */
    actorId: uuid("actor_id"),
    /** 发起请求的客户端：访客 IP、源端口、浏览器标识（合规要求记录）。系统操作为空 */
    ip: text("ip"),
    port: integer("port"),
    userAgent: text("user_agent"),
    payload: jsonb("payload").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    recordedAt: createdAt(),
  },
  (t) => [
    index("audit_log_time_idx").on(t.occurredAt),
    index("audit_log_actor_idx").on(t.actorId, t.occurredAt),
    index("audit_log_type_idx").on(t.type, t.occurredAt),
    index("audit_log_ip_idx").on(t.ip, t.occurredAt),
  ],
);
