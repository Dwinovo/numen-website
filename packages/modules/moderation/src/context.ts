import { appendEvents, type Db, type Tx } from "@numen/db-kit";
import { type Actor, AppError, type Authorizer, type Clock, createEvent, systemClock } from "@numen/kernel";
import { outbox } from "./db/schema";
import type { ModerationEvents } from "./events";

type Event = { [K in keyof ModerationEvents]: { type: K; payload: ModerationEvents[K] } }[keyof ModerationEvents];

/** 审核、下架、举报三部分共用的东西：数据库、时钟、发事件、检查权限 */
export function createContext(deps: { db: Db; authz: Authorizer; clock?: Clock | undefined }) {
  const clock = deps.clock ?? systemClock;
  return {
    db: deps.db,
    clock,
    /** 事件和数据同一个事务写进发件箱 */
    emit: (tx: Db | Tx, actor: Actor, ...events: Event[]) =>
      appendEvents(
        tx,
        outbox,
        events.map((e) => createEvent(e.type, e.payload, actor, clock.now())),
      ),
    /** 系统自己（userId 为空）不检查权限 */
    authorize: async (actor: Actor, permission: string) => {
      if (actor.userId !== null) await deps.authz.require(actor.userId, permission);
    },
  };
}

export type Context = ReturnType<typeof createContext>;

const REASON_MAX = 500;

/** 审核员、管理员写的原因或说明：去掉首尾空白，required 时至少两个字 */
export function cleanReason(input: string, required: boolean) {
  const reason = input.trim();
  if (required && reason.length < 2) throw new AppError("invalid", "moderation.reason_required", "请写明原因");
  if (reason.length > REASON_MAX) {
    throw new AppError("invalid", "moderation.reason_too_long", `原因不能超过 ${REASON_MAX} 个字`);
  }
  return reason;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

const MAX_PAGE_SIZE = 50;

export const pageOf = (query: { page?: number | undefined; pageSize?: number | undefined }) => {
  const pageSize = Math.min(Math.max(1, query.pageSize ?? 30), MAX_PAGE_SIZE);
  const page = Math.max(1, Math.floor(query.page ?? 1));
  return { page, pageSize, offset: (page - 1) * pageSize };
};
