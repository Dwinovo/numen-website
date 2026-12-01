import { PGlite } from "@electric-sql/pglite";
import {
  type Actor,
  AppError,
  type ContentInfo,
  type ContentScanner,
  createContentDirectory,
  isAppError,
  newId,
} from "@numen/kernel";
import { ManualClock, MemoryRateLimiter } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createComments } from "./comments";
import { outbox } from "./db/schema";
import type { EngagementEvents } from "./events";
import { engagementMigrations } from "./migrations";

const moderator = newId();
const banned = newId();
const act = (userId: string): Actor => ({ userId, client: null });

/** 出现「外挂」就拒绝的检查器 */
const scanner: ContentScanner = {
  key: "words",
  label: "敏感词",
  async scan(texts) {
    return texts.some((t) => t.text.includes("外挂"))
      ? { verdict: "reject", reasons: ["含有不允许发布的内容"] }
      : { verdict: "pass", reasons: [] };
  },
};

async function setup() {
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder: engagementMigrations.folder });
  const clock = new ManualClock();
  // 一种能评论的假内容（资源），和一种不能评论的
  const pages = new Map<string, ContentInfo>();
  const contents = createContentDirectory();
  const fake = {
    info: async (id: string) => pages.get(id) ?? null,
    setTakenDown: async () => {},
    setAuthorHidden: async () => {},
  };
  contents.register("page", fake);
  contents.register("profile", fake);
  const comments = createComments({
    db,
    contents,
    commentable: ["page"],
    scanners: [scanner],
    rateLimiter: new MemoryRateLimiter(clock),
    clock,
    authz: {
      async require(userId, permission) {
        if (userId === banned) throw new AppError("forbidden", "identity.forbidden", "没有权限");
        if (permission === "comment.moderate" && userId !== moderator) {
          throw new AppError("forbidden", "identity.forbidden", "没有权限");
        }
      },
    },
  });
  const page = (visible = true) => {
    const id = newId();
    pages.set(id, { ownerId: newId(), visible, summary: "一个资源", parent: null });
    return { type: "page", id };
  };
  const events = async () => (await db.select().from(outbox)).map((e) => e.type);
  const created = async () =>
    (await db.select().from(outbox).orderBy(outbox.occurredAt))
      .filter((e) => e.type === "engagement.comment_created")
      .map((e) => e.payload as EngagementEvents["engagement.comment_created"]);
  return { comments, page, events, created, clock };
}

const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));

describe("comments", () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ctx = await setup();
  });

  it("发表、回复：只有两层，回复的回复挂在顶层评论下并记着回复的是谁；最新的顶层评论在前，回复先发的在前", async () => {
    const target = ctx.page();
    const alice = newId();
    const bob = newId();
    const first = await ctx.comments.create({ target, body: "  很好用  " }, act(alice));
    expect(first.body).toBe("很好用");
    ctx.clock.advance(1);
    const reply = await ctx.comments.create({ target, body: "同意", replyToId: first.id }, act(bob));
    ctx.clock.advance(1);
    await ctx.comments.create({ target, body: "回复同意", replyToId: reply.id }, act(alice));
    ctx.clock.advance(1);
    await ctx.comments.create({ target, body: "第二条" }, act(bob));

    const page = await ctx.comments.list(target);
    expect(page.total).toBe(2);
    expect(page.items.map((t) => [t.body, t.replies.map((r) => r.body)])).toEqual([
      ["第二条", []],
      ["很好用", ["同意", "回复同意"]],
    ]);
    // 直接回复顶层评论的不标「回复谁」，回复楼里另一条回复的标出被回复的人
    expect(page.items[1]?.replies.map((r) => r.replyToAuthorId)).toEqual([null, bob]);
    expect(await ctx.events()).toHaveLength(4);
    expect((await ctx.created()).map((p) => [p.parentId, p.replyToId])).toEqual([
      [null, null],
      [first.id, first.id],
      [first.id, reply.id],
      [null, null],
    ]);
  });

  it("不能评论的情况：内容不可评论、不存在或不可见、空的、敏感词、没有权限、回复别处的评论", async () => {
    const target = ctx.page();
    const user = act(newId());
    expect(await code(ctx.comments.create({ target: { type: "profile", id: target.id }, body: "x" }, user))).toBe(
      "engagement.not_commentable",
    );
    expect(await code(ctx.comments.create({ target: ctx.page(false), body: "x" }, user))).toBe(
      "engagement.target_not_found",
    );
    expect(await code(ctx.comments.create({ target, body: "   " }, user))).toBe("engagement.comment_empty");
    expect(await code(ctx.comments.create({ target, body: "求个外挂" }, user))).toBe("engagement.comment_rejected");
    expect(await code(ctx.comments.create({ target, body: "你好" }, act(banned)))).toBe("identity.forbidden");
    const elsewhere = await ctx.comments.create({ target: ctx.page(), body: "别处" }, user);
    expect(await code(ctx.comments.create({ target, body: "x", replyToId: elsewhere.id }, user))).toBe(
      "engagement.parent_not_found",
    );
  });

  it("删除：作者本人或管理员可以删；删了的顶层评论有回复时留个位置", async () => {
    const target = ctx.page();
    const alice = newId();
    const top = await ctx.comments.create({ target, body: "原评论" }, act(alice));
    await ctx.comments.create({ target, body: "回复" }, act(newId()));
    const lonely = await ctx.comments.create({ target, body: "没人回" }, act(alice));
    await ctx.comments.create({ target, body: "楼下", replyToId: top.id }, act(newId()));

    expect(await code(ctx.comments.remove(top.id, act(newId())))).toBe("identity.forbidden");
    await ctx.comments.remove(top.id, act(moderator));
    await ctx.comments.remove(lonely.id, act(alice));
    expect(await code(ctx.comments.remove(lonely.id, act(alice)))).toBe("engagement.comment_not_found");

    const page = await ctx.comments.list(target);
    expect(page.items.map((t) => [t.removed, t.body, t.replies.length])).toEqual([
      [false, "回复", 0],
      [true, "", 1],
    ]);
  });

  it("作为一种内容：下架、恢复，作者被封禁时隐藏", async () => {
    const target = ctx.page();
    const alice = newId();
    const c = await ctx.comments.create({ target, body: "一条评论" }, act(alice));
    const { content } = ctx.comments;
    expect(await content.info(c.id)).toEqual({ ownerId: alice, visible: true, summary: "一条评论", parent: target });

    await content.setTakenDown(c.id, true);
    expect((await ctx.comments.list(target)).total).toBe(0);
    await content.setTakenDown(c.id, false);
    expect((await ctx.comments.list(target)).total).toBe(1);

    await content.setAuthorHidden(alice, true);
    expect((await content.info(c.id))?.visible).toBe(false);
    expect((await ctx.comments.list(target)).total).toBe(0);
    await content.setAuthorHidden(alice, false);
    expect((await ctx.comments.list(target)).total).toBe(1);

    // 作者自己删掉的，恢复也不会回来
    await ctx.comments.remove(c.id, act(alice));
    await content.setTakenDown(c.id, false);
    expect((await ctx.comments.list(target)).total).toBe(0);
  });
});
