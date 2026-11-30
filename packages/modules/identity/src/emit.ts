import { appendEvents, type Db, type Tx } from "@numen/db-kit";
import { type Actor, type Clock, createEvent } from "@numen/kernel";
import { outbox } from "./db/schema";
import type { IdentityEvent } from "./events";

/** 把 identity 的事件写进发件箱。传入业务事务，事件和数据一起提交 */
export const emitIdentity = (tx: Db | Tx, clock: Clock, actor: Actor, ...events: IdentityEvent[]) =>
  appendEvents(
    tx,
    outbox,
    events.map((e) => createEvent(e.type, e.payload, actor, clock.now())),
  );
