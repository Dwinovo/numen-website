import { PGlite } from "@electric-sql/pglite";
import { createEvent, type DomainEvent, InProcessEventBus, SYSTEM_ACTOR } from "@numen/kernel";
import { ManualClock } from "@numen/kernel/testing";
import { pgSchema } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/pglite";
import { describe, expect, it } from "vitest";
import { appendEvents, createOutboxRelay, outboxTable } from "./outbox";

const table = outboxTable(pgSchema("demo"));

async function setup() {
  const client = new PGlite();
  // 表结构和各模块迁移里生成的一致
  await client.exec(`
    create schema demo;
    create table demo.outbox (
      id uuid primary key, type text not null, payload jsonb not null, actor_id uuid, actor_client jsonb,
      occurred_at timestamptz not null, attempts integer not null default 0,
      next_attempt_at timestamptz not null default now(), last_error text
    );`);
  const db = drizzle({ client });
  const clock = new ManualClock(new Date());
  const bus = new InProcessEventBus();
  const relay = createOutboxRelay({ db, outboxes: [table], bus, clock });
  return { db, clock, bus, relay };
}

describe("outbox", () => {
  it("分发成功就删除；失败的按退避时间重试，其他事件不受影响", async () => {
    const { db, clock, bus, relay } = await setup();
    const received: DomainEvent[] = [];
    let failOnce = true;
    bus.subscribe("demo.a", async (e) => {
      received.push(e);
    });
    bus.subscribe("demo.b", async () => {
      if (failOnce) {
        failOnce = false;
        throw new Error("下游暂时不可用");
      }
    });

    const client = { ip: "10.0.0.1", port: 52011, userAgent: "Mozilla/5.0" };
    const actor = { userId: null, client };
    await appendEvents(db, table, [
      createEvent("demo.b", { n: 1 }, SYSTEM_ACTOR, new Date(clock.now().getTime() - 1000)),
      createEvent("demo.a", { n: 2 }, actor, clock.now()),
    ]);

    expect(await relay.drain()).toBe(2);
    expect(received.map((e) => [e.payload, e.actor.client])).toEqual([[{ n: 2 }, client]]);
    const [failed] = await db.select().from(table);
    expect([failed?.type, failed?.attempts, failed?.lastError]).toEqual([
      "demo.b",
      1,
      "demo.b 有 1 个处理器失败：下游暂时不可用",
    ]);

    // 还没到重试时间
    expect(await relay.drain()).toBe(0);
    clock.advance(5);
    expect(await relay.drain()).toBe(1);
    expect(await db.select().from(table)).toEqual([]);
  });

  it("订阅全部事件的处理器也会收到", async () => {
    const { db, clock, bus, relay } = await setup();
    const types: string[] = [];
    bus.subscribeAll(async (e) => {
      types.push(e.type);
    });
    await appendEvents(db, table, [
      createEvent("demo.x", {}, SYSTEM_ACTOR, clock.now()),
      createEvent("demo.y", {}, SYSTEM_ACTOR, clock.now()),
    ]);
    await relay.drain();
    expect(types.sort()).toEqual(["demo.x", "demo.y"]);
  });
});
