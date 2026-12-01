import { PGlite } from "@electric-sql/pglite";
import { type Actor, AppError, type ContentInfo, createContentDirectory, isAppError, newId } from "@numen/kernel";
import { ManualClock, MemoryRateLimiter } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { describe, expect, it } from "vitest";
import { outbox } from "./db/schema";
import { engagementMigrations } from "./migrations";
import { createReactions } from "./reactions";

const banned = newId();
const act = (userId: string): Actor => ({ userId, client: null });
const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));

async function setup() {
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder: engagementMigrations.folder });
  const clock = new ManualClock();
  const pages = new Map<string, ContentInfo>();
  const contents = createContentDirectory();
  const fake = {
    info: async (id: string) => pages.get(id) ?? null,
    setTakenDown: async () => {},
    setAuthorHidden: async () => {},
  };
  contents.register("page", fake);
  contents.register("note", fake);
  const reactions = createReactions({
    db,
    contents,
    kinds: { like: { label: "点赞", targets: ["page"] }, favorite: { label: "收藏", targets: ["page"] } },
    rateLimiter: new MemoryRateLimiter(clock),
    clock,
    authz: {
      async require(userId) {
        if (userId === banned) throw new AppError("forbidden", "identity.forbidden", "没有权限");
      },
    },
  });
  const page = (visible = true, type = "page") => {
    const id = newId();
    pages.set(id, { ownerId: newId(), visible, summary: "一个资源", parent: null });
    return { type, id };
  };
  const events = async () => (await db.select().from(outbox)).map((e) => [e.type, (e.payload as { on: boolean }).on]);
  return { reactions, page, events, clock, pages };
}

describe("reactions", () => {
  it("toggles idempotently, counts, and reports the viewer's state", async () => {
    const { reactions, page, events } = await setup();
    const target = page();
    const [alice, bob] = [newId(), newId()];

    await reactions.set({ target, kind: "like", on: true }, act(alice));
    await reactions.set({ target, kind: "like", on: true }, act(alice)); // 重复点不累加
    await reactions.set({ target, kind: "like", on: true }, act(bob));
    await reactions.set({ target, kind: "favorite", on: true }, act(bob));
    expect(await reactions.count(target, "like")).toBe(2);
    expect(await reactions.state(target, alice)).toEqual({
      counts: { like: 2, favorite: 1 },
      mine: { like: true, favorite: false },
    });
    expect(await reactions.state(target, null)).toEqual({
      counts: { like: 2, favorite: 1 },
      mine: { like: false, favorite: false },
    });

    await reactions.set({ target, kind: "like", on: false }, act(alice));
    await reactions.set({ target, kind: "like", on: false }, act(alice));
    expect(await reactions.count(target, "like")).toBe(1);
    // 只有真正变了才发事件
    expect(await events()).toEqual([
      ["engagement.reaction_changed", true],
      ["engagement.reaction_changed", true],
      ["engagement.reaction_changed", true],
      ["engagement.reaction_changed", false],
    ]);
  });

  it("refuses unknown kinds, wrong content types, hidden content and users without permission", async () => {
    const { reactions, page } = await setup();
    const user = act(newId());
    expect(await code(reactions.set({ target: page(), kind: "clap", on: true }, user))).toBe(
      "engagement.reaction_unknown",
    );
    expect(await code(reactions.set({ target: page(true, "note"), kind: "like", on: true }, user))).toBe(
      "engagement.reaction_not_allowed",
    );
    const hidden = page(false);
    expect(await code(reactions.set({ target: hidden, kind: "like", on: true }, user))).toBe(
      "engagement.target_not_found",
    );
    // 下架后仍然可以取消
    expect(await code(reactions.set({ target: hidden, kind: "like", on: false }, user))).toBe("ok");
    expect(await code(reactions.set({ target: page(), kind: "like", on: true }, act(banned)))).toBe(
      "identity.forbidden",
    );
    expect(await code(reactions.set({ target: page(), kind: "like", on: true }, { userId: null, client: null }))).toBe(
      "request.unauthorized",
    );
  });

  it("lists what someone favorited, newest first, page by page", async () => {
    const { reactions, page, clock } = await setup();
    const me = act(newId());
    const targets = [page(), page(), page()];
    for (const target of targets) {
      await reactions.set({ target, kind: "favorite", on: true }, me);
      clock.advance(1000);
    }
    const first = await reactions.reactedBy({ userId: me.userId!, kind: "favorite", limit: 2 });
    expect(first.items.map((i) => i.target.id)).toEqual([targets[2]!.id, targets[1]!.id]);
    const second = await reactions.reactedBy({
      userId: me.userId!,
      kind: "favorite",
      limit: 2,
      cursor: first.nextCursor!,
    });
    expect(second.items.map((i) => i.target.id)).toEqual([targets[0]!.id]);
    expect(second.nextCursor).toBeNull();
  });
});
