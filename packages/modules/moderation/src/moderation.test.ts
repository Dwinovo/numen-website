import { PGlite } from "@electric-sql/pglite";
import {
  type Actor,
  AppError,
  type ContentInfo,
  type ContentScanner,
  contentKey,
  createContentDirectory,
  isAppError,
  newId,
} from "@numen/kernel";
import { ManualClock, MemoryRateLimiter } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { outbox } from "./db/schema";
import { moderationMigrations } from "./migrations";
import { createModeration } from "./moderation";
import type { ReviewMaterial, Submission } from "./review";

const reviewer = newId();
const stranger = newId();
const reviewerActor: Actor = { userId: reviewer, client: { ip: "1.1.1.1", port: null, userAgent: null } };

/** 只认一个词的检查器：出现 flagWord 标记，出现 rejectWord 拒绝 */
const scanner = (key: string, words: { flag?: string; reject?: string }): ContentScanner => ({
  key,
  label: `检查器 ${key}`,
  async scan(texts) {
    const hit = (w?: string) => (w ? texts.find((t) => t.text.includes(w)) : undefined);
    const rejected = hit(words.reject);
    if (rejected) return { verdict: "reject", reasons: [`「${rejected.source}」不合规`] };
    const flagged = hit(words.flag);
    if (flagged) return { verdict: "flag", reasons: [`「${flagged.source}」需要看一下`] };
    return { verdict: "pass", reasons: [] };
  },
});

async function setup(scanners: ContentScanner[] = [scanner("words", { flag: "挂机", reject: "外挂" })]) {
  const client = new PGlite();
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: moderationMigrations.folder });
  const materials = new Map<string, ReviewMaterial>();
  const clock = new ManualClock();
  // 一种假的内容，只放在内存里
  const items = new Map<string, ContentInfo>();
  const contents = createContentDirectory();
  contents.register("note", {
    info: async (id) => items.get(id) ?? null,
    setTakenDown: async () => {},
    setAuthorHidden: async () => {},
  });
  const moderation = createModeration({
    db,
    contents,
    source: { versionForReview: async (id) => materials.get(id) ?? null },
    scanners,
    reasons: [
      { key: "spam", label: "广告" },
      { key: "other", label: "其他" },
    ],
    rateLimiter: new MemoryRateLimiter(clock),
    // 审核员什么都能做；其他人只能举报
    authz: {
      async require(userId, permission) {
        if (userId !== reviewer && permission !== "report.create") {
          throw new AppError("forbidden", "identity.forbidden", "没有权限");
        }
      },
    },
    isExempt: async (authorId) => authorId === "official",
    clock,
  });
  /** 登记一条内容，返回它的引用 */
  const note = (ownerId = newId(), visible = true) => {
    const id = newId();
    items.set(id, { ownerId, visible, summary: "一条笔记", parent: null });
    return { type: "note", id };
  };

  /** 提交一个版本并开始审核 */
  async function submit(content = "# 挖矿\n先找铁矿", overrides: Partial<ReviewMaterial> = {}) {
    const s: Submission = {
      versionId: newId(),
      resourceId: newId(),
      kind: "skill",
      authorId: newId(),
      name: "mining",
      version: "1.0.0",
      title: "挖矿",
      submittedAt: new Date("2026-01-01T00:00:00Z"),
    };
    materials.set(s.versionId, {
      status: "pending_review",
      name: s.name,
      title: s.title,
      summary: "找矿和下矿",
      notes: "",
      files: [{ path: "SKILL.md", content }],
      payload: { delivery: "package" },
      ...overrides,
    });
    await moderation.review.open(s);
    return s;
  }
  const events = async () => (await db.select().from(outbox)).map((e) => [e.type, e.payload]);
  const open = async () => (await moderation.review.queue({ filter: "open" }, reviewerActor)).items;
  return { moderation, materials, submit, events, open, note };
}

describe("moderation", () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ctx = await setup();
  });

  it("免审作者直接公开，其余进审核", async () => {
    expect(await ctx.moderation.review.policy({ authorId: "official" })).toBe("publish");
    expect(await ctx.moderation.review.policy({ authorId: "someone" })).toBe("review");
  });

  it("自动检查都通过：进人工队列；被标记的排前面", async () => {
    const plain = await ctx.submit();
    const flagged = await ctx.submit("挂机刷铁");
    expect((await ctx.open()).map((c) => [c.versionId, c.status, c.flagged])).toEqual([
      [flagged.versionId, "pending", true],
      [plain.versionId, "pending", false],
    ]);
    expect(await ctx.events()).toEqual([]);
  });

  it("自动检查拒绝：直接拒绝，原因带上检查器名，作者能看到", async () => {
    const s = await ctx.submit("推荐一个外挂");
    expect(await ctx.open()).toEqual([]);
    const [[type, payload]] = (await ctx.events()) as [[string, Record<string, unknown>]];
    expect(type).toBe("moderation.version_rejected");
    expect(payload).toMatchObject({
      versionId: s.versionId,
      automatic: true,
      reason: "检查器 words：「SKILL.md」不合规",
    });
  });

  it("重复收到同一个提交只建一条审核", async () => {
    const s = await ctx.submit();
    await ctx.moderation.review.open(s);
    expect(await ctx.open()).toHaveLength(1);
  });

  it("人工通过和拒绝：发事件、记录审核员；拒绝必须写原因；处理过的不能再处理", async () => {
    const a = await ctx.submit();
    const b = await ctx.submit();
    const [first, second] = (await ctx.open()).map((c) => c.id);
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));

    expect(
      await code(
        ctx.moderation.review.decide({ caseId: first!, approve: true, reason: "" }, { userId: stranger, client: null }),
      ),
    ).toBe("identity.forbidden");
    expect(
      await code(ctx.moderation.review.decide({ caseId: second!, approve: false, reason: " " }, reviewerActor)),
    ).toBe("moderation.reason_required");

    await ctx.moderation.review.decide({ caseId: first!, approve: true, reason: "" }, reviewerActor);
    await ctx.moderation.review.decide({ caseId: second!, approve: false, reason: "说明太短" }, reviewerActor);
    expect(
      await code(ctx.moderation.review.decide({ caseId: first!, approve: false, reason: "反悔" }, reviewerActor)),
    ).toBe("moderation.case_closed");

    expect((await ctx.events()).map(([t]) => t)).toEqual([
      "moderation.version_approved",
      "moderation.version_rejected",
    ]);
    const detail = await ctx.moderation.review.detail(second!, reviewerActor);
    expect(detail?.case).toMatchObject({
      versionId: b.versionId,
      status: "rejected",
      decidedBy: reviewer,
      reason: "说明太短",
    });
    expect(detail?.records.map((r) => [r.label, r.verdict])).toEqual([
      ["检查器 words", "pass"],
      ["人工审核", "reject"],
    ]);
    const decided = await ctx.moderation.review.queue({ filter: "decided" }, reviewerActor);
    expect(decided.items.map((c) => c.versionId).sort()).toEqual([a.versionId, b.versionId].sort());
  });

  it("作者撤回后关掉审核；事件晚到时已撤回的不再建审核", async () => {
    const s = await ctx.submit();
    await ctx.moderation.review.withdraw(s.versionId);
    expect(await ctx.open()).toEqual([]);

    await ctx.submit("内容", { status: "withdrawn" });
    expect(await ctx.open()).toEqual([]);
    expect(
      (await ctx.moderation.review.queue({ filter: "decided" }, reviewerActor)).items.map((c) => c.versionId),
    ).toEqual([s.versionId]);
  });

  it("检查器出错时留在自动检查中，重投后从头再查一遍", async () => {
    let fail = true;
    ctx = await setup([
      {
        key: "flaky",
        label: "不稳定的检查器",
        async scan() {
          if (fail) throw new Error("服务暂时不可用");
          return { verdict: "pass", reasons: [] };
        },
      },
    ]);
    const s = await ctx.submit().catch(() => null);
    expect(s).toBeNull();
    expect((await ctx.open()).map((c) => c.status)).toEqual(["screening"]);
    fail = false;
    const [c] = await ctx.open();
    await ctx.moderation.review.open(c!);
    expect((await ctx.open()).map((x) => x.status)).toEqual(["pending"]);
  });

  it("下架、恢复要写原因，对象必须存在，记录按时间倒序", async () => {
    const target = ctx.note();
    const { sanctions } = ctx.moderation;
    await sanctions.takeDown({ target, reason: "侵权投诉" }, reviewerActor);
    await sanctions.restore({ target, reason: "已核实不侵权" }, reviewerActor);
    const history = (await sanctions.history([target], reviewerActor)).get(contentKey(target));
    expect(history?.map((h) => h.action).sort()).toEqual(["restore", "takedown"]);
    expect((await ctx.events()).map(([t, p]) => [t, (p as { target: unknown }).target])).toEqual([
      ["moderation.content_taken_down", target],
      ["moderation.content_restored", target],
    ]);
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));
    expect(await code(sanctions.takeDown({ target, reason: "" }, reviewerActor))).toBe("moderation.reason_required");
    const missing = { type: "note", id: newId() };
    expect(await code(sanctions.takeDown({ target: missing, reason: "不存在" }, reviewerActor))).toBe(
      "moderation.content_not_found",
    );
    const unknownType = { type: "nope", id: target.id };
    expect(await code(sanctions.takeDown({ target: unknownType, reason: "未知类型" }, reviewerActor))).toBe(
      "moderation.content_not_found",
    );
  });

  it("举报：只能举报别人的、看得见的内容，处理完之前同一人只能举报一次", async () => {
    const owner = newId();
    const target = ctx.note(owner);
    const alice: Actor = { userId: newId(), client: null };
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));
    const { reports } = ctx.moderation;

    expect(await code(reports.create({ target, reason: "spam" }, alice))).toBe("ok");
    expect(await code(reports.create({ target, reason: "other" }, alice))).toBe("moderation.report_duplicate");
    expect(await code(reports.create({ target, reason: "nope" }, alice))).toBe("moderation.report_reason");
    expect(await code(reports.create({ target, reason: "spam" }, { userId: owner, client: null }))).toBe(
      "moderation.report_own",
    );
    expect(await code(reports.create({ target: ctx.note(owner, false), reason: "spam" }, alice))).toBe(
      "moderation.content_not_found",
    );
  });

  it("举报合并成组处理：成立就下架，驳回只关掉举报；处理过的可以再被举报", async () => {
    const { reports } = ctx.moderation;
    const a = ctx.note();
    const b = ctx.note();
    const [u1, u2, u3] = [newId(), newId(), newId()].map((userId): Actor => ({ userId, client: null }));
    await reports.create({ target: a, reason: "spam", detail: "刷屏" }, u1!);
    await reports.create({ target: a, reason: "spam" }, u2!);
    await reports.create({ target: a, reason: "other" }, u3!);
    await reports.create({ target: b, reason: "other" }, u1!);

    const open = await reports.queue({ filter: "open" }, reviewerActor);
    expect(open.total).toBe(2);
    expect(open.items.map((g) => [g.target.id, g.count, g.reasons, g.reports.length])).toEqual([
      [
        a.id,
        3,
        [
          { key: "spam", count: 2 },
          { key: "other", count: 1 },
        ],
        3,
      ],
      [b.id, 1, [{ key: "other", count: 1 }], 1],
    ]);

    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));
    // 普通用户不能处理；成立必须写说明
    expect(await code(reports.resolve({ target: a, uphold: false, note: "" }, u1!))).toBe("identity.forbidden");
    expect(await code(reports.resolve({ target: a, uphold: true, note: "" }, reviewerActor))).toBe(
      "moderation.reason_required",
    );

    await reports.resolve({ target: a, uphold: true, note: "确认是广告" }, reviewerActor);
    await reports.resolve({ target: b, uphold: false, note: "" }, reviewerActor);
    expect(await code(reports.resolve({ target: b, uphold: false, note: "" }, reviewerActor))).toBe(
      "moderation.reports_handled",
    );

    expect((await reports.queue({ filter: "open" }, reviewerActor)).total).toBe(0);
    const closed = await reports.queue({ filter: "closed" }, reviewerActor);
    const byTarget = new Map(closed.items.map((g) => [g.target.id, [g.status, g.count, g.note]]));
    expect(byTarget.get(a.id)).toEqual(["upheld", 3, "确认是广告"]);
    expect(byTarget.get(b.id)).toEqual(["dismissed", 1, null]);
    expect((await ctx.events()).map(([t]) => t).filter((t) => t !== "moderation.content_reported")).toEqual([
      "moderation.content_taken_down",
      "moderation.reports_resolved",
      "moderation.reports_resolved",
    ]);

    // 驳回之后同一个人可以再举报
    expect(await code(reports.create({ target: b, reason: "spam" }, u1!))).toBe("ok");
  });
});
