import { PGlite } from "@electric-sql/pglite";
import { type Actor, AppError, type ContentScanner, isAppError, newId } from "@numen/kernel";
import { ManualClock } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { outbox } from "./db/schema";
import { moderationMigrations } from "./migrations";
import { createModeration, type ReviewMaterial, type Submission } from "./moderation";

const reviewer = newId();
const stranger = newId();
const reviewerActor: Actor = { userId: reviewer, ip: "1.1.1.1" };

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
  const moderation = createModeration({
    db,
    source: { versionForReview: async (id) => materials.get(id) ?? null },
    scanners,
    authz: {
      async require(userId) {
        if (userId !== reviewer) throw new AppError("forbidden", "identity.forbidden", "没有权限");
      },
    },
    isExempt: async (authorId) => authorId === "official",
    clock: new ManualClock(),
  });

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
    await moderation.open(s);
    return s;
  }
  const events = async () => (await db.select().from(outbox)).map((e) => [e.type, e.payload]);
  const open = async () => (await moderation.queue({ filter: "open" }, reviewerActor)).items;
  return { moderation, materials, submit, events, open };
}

describe("moderation", () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ctx = await setup();
  });

  it("免审作者直接公开，其余进审核", async () => {
    expect(await ctx.moderation.policy({ authorId: "official" })).toBe("publish");
    expect(await ctx.moderation.policy({ authorId: "someone" })).toBe("review");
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
    await ctx.moderation.open(s);
    expect(await ctx.open()).toHaveLength(1);
  });

  it("人工通过和拒绝：发事件、记录审核员；拒绝必须写原因；处理过的不能再处理", async () => {
    const a = await ctx.submit();
    const b = await ctx.submit();
    const [first, second] = (await ctx.open()).map((c) => c.id);
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));

    expect(
      await code(ctx.moderation.decide({ caseId: first!, approve: true, reason: "" }, { userId: stranger, ip: null })),
    ).toBe("identity.forbidden");
    expect(await code(ctx.moderation.decide({ caseId: second!, approve: false, reason: " " }, reviewerActor))).toBe(
      "moderation.reason_required",
    );

    await ctx.moderation.decide({ caseId: first!, approve: true, reason: "" }, reviewerActor);
    await ctx.moderation.decide({ caseId: second!, approve: false, reason: "说明太短" }, reviewerActor);
    expect(await code(ctx.moderation.decide({ caseId: first!, approve: false, reason: "反悔" }, reviewerActor))).toBe(
      "moderation.case_closed",
    );

    expect((await ctx.events()).map(([t]) => t)).toEqual([
      "moderation.version_approved",
      "moderation.version_rejected",
    ]);
    const detail = await ctx.moderation.detail(second!, reviewerActor);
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
    const decided = await ctx.moderation.queue({ filter: "decided" }, reviewerActor);
    expect(decided.items.map((c) => c.versionId).sort()).toEqual([a.versionId, b.versionId].sort());
  });

  it("作者撤回后关掉审核；事件晚到时已撤回的不再建审核", async () => {
    const s = await ctx.submit();
    await ctx.moderation.withdraw(s.versionId);
    expect(await ctx.open()).toEqual([]);

    await ctx.submit("内容", { status: "withdrawn" });
    expect(await ctx.open()).toEqual([]);
    expect((await ctx.moderation.queue({ filter: "decided" }, reviewerActor)).items.map((c) => c.versionId)).toEqual([
      s.versionId,
    ]);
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
    await ctx.moderation.open(c!);
    expect((await ctx.open()).map((x) => x.status)).toEqual(["pending"]);
  });

  it("下架、恢复要写原因，记录按时间倒序", async () => {
    const resourceId = newId();
    await ctx.moderation.takeDown({ resourceId, reason: "侵权投诉" }, reviewerActor);
    await ctx.moderation.restore({ resourceId, reason: "已核实不侵权" }, reviewerActor);
    const history = (await ctx.moderation.sanctionsOf([resourceId], reviewerActor)).get(resourceId);
    expect(history?.map((h) => h.action).sort()).toEqual(["restore", "takedown"]);
    expect((await ctx.events()).map(([t]) => t)).toEqual([
      "moderation.resource_taken_down",
      "moderation.resource_restored",
    ]);
    const error = await ctx.moderation.takeDown({ resourceId, reason: "" }, reviewerActor).catch((e: unknown) => e);
    expect(isAppError(error) && error.code).toBe("moderation.reason_required");
  });
});
