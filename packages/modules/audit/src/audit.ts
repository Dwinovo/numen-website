import { type Db, escapeLike } from "@numen/db-kit";
import type { Actor, Authorizer, DomainEvent } from "@numen/kernel";
import { and, count, desc, eq, like, type SQL, sql } from "drizzle-orm";
import { auditLog } from "./db/schema";
import { auditPermissions } from "./permissions";

export interface AuditDeps {
  db: Db;
  authz: Authorizer;
}

export interface AuditEntry {
  id: string;
  type: string;
  actorId: string | null;
  ip: string | null;
  port: number | null;
  userAgent: string | null;
  payload: unknown;
  occurredAt: Date;
}

export interface AuditQuery {
  /** 只看某个模块（如 `moderation`）或某种事件（如 `moderation.version_approved`） */
  type?: string | undefined;
  actorId?: string | undefined;
  /** 来自某个 IP 的操作 */
  ip?: string | undefined;
  /** 事件内容里包含这段文字，比如某个资源或用户的 ID */
  q?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
}

const MAX_PAGE_SIZE = 100;

/**
 * 操作日志：订阅所有领域事件，原样记下谁、从哪里（IP、端口、浏览器）、什么时候、做了什么。
 * 不认识任何具体事件，模块加了新事件自动就会被记录。
 */
export function createAudit({ db, authz }: AuditDeps) {
  return {
    /** 记录一条事件。事件可能重复投递，按 ID 去重 */
    async record(event: DomainEvent): Promise<void> {
      await db
        .insert(auditLog)
        .values({
          id: event.id,
          type: event.type,
          actorId: event.actor.userId,
          ip: event.actor.client?.ip ?? null,
          port: event.actor.client?.port ?? null,
          userAgent: event.actor.client?.userAgent ?? null,
          payload: event.payload,
          occurredAt: event.occurredAt,
        })
        .onConflictDoNothing();
    },

    async query(
      query: AuditQuery,
      actor: Actor,
    ): Promise<{ items: AuditEntry[]; total: number; page: number; pageSize: number }> {
      if (actor.userId !== null) await authz.require(actor.userId, auditPermissions.logView.key);
      const pageSize = Math.min(Math.max(1, query.pageSize ?? 50), MAX_PAGE_SIZE);
      const page = Math.max(1, Math.floor(query.page ?? 1));
      const type = query.type?.trim();
      const q = query.q?.trim();
      const conditions: (SQL | undefined)[] = [
        type
          ? type.includes(".")
            ? eq(auditLog.type, type)
            : like(auditLog.type, `${escapeLike(type)}.%`)
          : undefined,
        query.actorId ? eq(auditLog.actorId, query.actorId) : undefined,
        query.ip?.trim() ? eq(auditLog.ip, query.ip.trim()) : undefined,
        q ? sql`${auditLog.payload}::text ilike ${`%${escapeLike(q)}%`}` : undefined,
      ];
      const where = and(...conditions);
      const [items, [totalRow]] = await Promise.all([
        db
          .select({
            id: auditLog.id,
            type: auditLog.type,
            actorId: auditLog.actorId,
            ip: auditLog.ip,
            port: auditLog.port,
            userAgent: auditLog.userAgent,
            payload: auditLog.payload,
            occurredAt: auditLog.occurredAt,
          })
          .from(auditLog)
          .where(where)
          .orderBy(desc(auditLog.occurredAt), desc(auditLog.id))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db.select({ total: count() }).from(auditLog).where(where),
      ]);
      return { items, total: totalRow?.total ?? 0, page, pageSize };
    },
  };
}

export type Audit = ReturnType<typeof createAudit>;
