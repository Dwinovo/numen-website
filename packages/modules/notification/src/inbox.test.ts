import { PGlite } from "@electric-sql/pglite";
import { newId } from "@numen/kernel";
import { ManualClock } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { describe, expect, it } from "vitest";
import { createInbox } from "./inbox";
import { notificationMigrations } from "./migrations";

async function setup() {
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder: notificationMigrations.folder });
  const clock = new ManualClock();
  return { inbox: createInbox({ db, clock }), clock };
}

describe("inbox", () => {
  it("delivers once per event, lists newest first and counts unread", async () => {
    const { inbox, clock } = await setup();
    const [alice, bob] = [newId(), newId()];
    const subject = { type: "resource", id: newId() };
    const first = newId();
    await inbox.deliver(first, [{ recipientId: alice, kind: "approved", params: { title: "挖矿" }, subject }]);
    await inbox.deliver(first, [{ recipientId: alice, kind: "approved", params: { title: "挖矿" }, subject }]); // 重投
    clock.advance(10);
    await inbox.deliver(newId(), [
      { recipientId: alice, kind: "replied", params: { who: "bob" }, subject: null },
      { recipientId: bob, kind: "replied", params: { who: "alice" }, subject: null },
    ]);

    const page = await inbox.list(alice);
    expect(page.items.map((i) => [i.kind, i.read])).toEqual([
      ["replied", false],
      ["approved", false],
    ]);
    expect(page.items[1]?.subject).toEqual(subject);
    expect(await inbox.unreadCount(alice)).toBe(2);
    expect(await inbox.unreadCount(bob)).toBe(1);
  });

  it("marks only the reader's own notices as read", async () => {
    const { inbox } = await setup();
    const [alice, bob] = [newId(), newId()];
    await inbox.deliver(newId(), [
      { recipientId: alice, kind: "a", params: {}, subject: null },
      { recipientId: alice, kind: "b", params: {}, subject: null },
      { recipientId: bob, kind: "c", params: {}, subject: null },
    ]);
    const [one] = (await inbox.list(alice)).items;
    const bobs = (await inbox.list(bob)).items.map((i) => i.id);
    await inbox.markRead(alice, [one!.id, ...bobs]); // 别人的 ID 不受影响
    expect(await inbox.unreadCount(alice)).toBe(1);
    expect(await inbox.unreadCount(bob)).toBe(1);
    await inbox.markRead(alice);
    expect(await inbox.unreadCount(alice)).toBe(0);
  });

  it("pages backwards with a cursor", async () => {
    const { inbox, clock } = await setup();
    const me = newId();
    for (const kind of ["a", "b", "c"]) {
      await inbox.deliver(newId(), [{ recipientId: me, kind, params: {}, subject: null }]);
      clock.advance(1);
    }
    const first = await inbox.list(me, { limit: 2 });
    expect(first.items.map((i) => i.kind)).toEqual(["c", "b"]);
    const second = await inbox.list(me, { limit: 2, cursor: first.nextCursor! });
    expect(second.items.map((i) => i.kind)).toEqual(["a"]);
    expect(second.nextCursor).toBeNull();
  });
});
