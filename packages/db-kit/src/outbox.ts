import { type Actor, type ClientInfo, type Clock, type DomainEvent, type EventBus, systemClock } from "@numen/kernel";
import { asc, eq, lte, sql } from "drizzle-orm";
import { index, integer, jsonb, type PgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Db, Tx } from "./db";

/**
 * 发件箱：事件和业务数据在同一个事务里写进本模块 schema 下的 outbox 表，提交后再由分发器交给事件总线。
 * 这样「数据改了但事件丢了」和「事件发了但数据回滚了」都不会发生。
 *
 * 每个模块在自己的 schema.ts 里写 `export const outbox = outboxTable(本模块的 schema)`，迁移随模块生成。
 */
export const outboxTable = (schema: PgSchema) =>
  schema.table(
    "outbox",
    {
      /** 就是事件 ID，订阅方可以拿它去重 */
      id: uuid("id").primaryKey(),
      type: text("type").notNull(),
      payload: jsonb("payload").notNull(),
      actorId: uuid("actor_id"),
      /** 发起请求的客户端（IP、端口、浏览器标识），系统操作为空 */
      actorClient: jsonb("actor_client").$type<ClientInfo>(),
      occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
      /** 分发失败的次数；成功后整行删除 */
      attempts: integer("attempts").notNull().default(0),
      nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
      lastError: text("last_error"),
    },
    (t) => [index("outbox_next_attempt_idx").on(t.nextAttemptAt)],
  );

export type OutboxTable = ReturnType<typeof outboxTable>;

/** 有新事件时通知分发器马上来取（事务提交后才送达），没收到通知也会定时轮询 */
export const OUTBOX_CHANNEL = "numen_outbox";

/** 在业务事务里写入事件 */
export async function appendEvents(tx: Db | Tx, table: OutboxTable, events: readonly DomainEvent[]): Promise<void> {
  if (events.length === 0) return;
  await tx.insert(table).values(
    events.map((e) => ({
      id: e.id,
      type: e.type,
      payload: e.payload,
      actorId: e.actor.userId,
      actorClient: e.actor.client,
      occurredAt: e.occurredAt,
      // 用事件自己的时间而不是数据库的 now()，时钟只有一个来源
      nextAttemptAt: e.occurredAt,
    })),
  );
  await tx.execute(sql`select pg_notify(${OUTBOX_CHANNEL}, '')`);
}

export interface OutboxRelayOptions {
  db: Db;
  /** 所有模块的发件箱 */
  outboxes: readonly OutboxTable[];
  /** 分发器只往总线上发，不关心有哪些事件和订阅 */
  bus: Pick<EventBus, "publish">;
  clock?: Clock;
  batchSize?: number;
  onError?: (error: unknown, event: DomainEvent) => void;
}

const MAX_BACKOFF_SECONDS = 3600;
const backoffSeconds = (attempts: number) => Math.min(MAX_BACKOFF_SECONDS, 5 * 2 ** (attempts - 1));

/**
 * 发件箱分发器：取出到期的事件交给总线，成功就删除，失败就按指数退避（5 秒起，最长 1 小时）重试。
 * 多个进程同时分发也没关系：取事件时用 SKIP LOCKED，同一条事件同一时间只有一个进程在处理。
 */
export function createOutboxRelay(options: OutboxRelayOptions) {
  const { db, bus } = options;
  const clock = options.clock ?? systemClock;
  const batchSize = options.batchSize ?? 50;

  async function drainTable(table: OutboxTable): Promise<number> {
    return db.transaction(async (tx) => {
      const now = clock.now();
      const rows = await tx
        .select()
        .from(table)
        .where(lte(table.nextAttemptAt, now))
        .orderBy(asc(table.occurredAt), asc(table.id))
        .limit(batchSize)
        .for("update", { skipLocked: true });
      for (const row of rows) {
        const actor: Actor = { userId: row.actorId, client: row.actorClient };
        const event: DomainEvent = {
          id: row.id,
          type: row.type,
          occurredAt: row.occurredAt,
          actor,
          payload: row.payload,
        };
        try {
          await bus.publish([event]);
          await tx.delete(table).where(eq(table.id, row.id));
        } catch (error) {
          const attempts = row.attempts + 1;
          await tx
            .update(table)
            .set({
              attempts,
              nextAttemptAt: new Date(now.getTime() + backoffSeconds(attempts) * 1000),
              lastError: (error instanceof Error ? error.message : String(error)).slice(0, 2000),
            })
            .where(eq(table.id, row.id));
          options.onError?.(error, event);
        }
      }
      return rows.length;
    });
  }

  return {
    /** 把所有到期的事件分发完，返回处理了多少条（含失败的） */
    async drain(): Promise<number> {
      let total = 0;
      for (const table of options.outboxes) {
        // 取满一批说明可能还有，接着取；失败的事件推迟到以后，不会被反复取到
        let n: number;
        do {
          n = await drainTable(table);
          total += n;
        } while (n === batchSize);
      }
      return total;
    },
  };
}

export type OutboxRelay = ReturnType<typeof createOutboxRelay>;
