import { PGlite } from "@electric-sql/pglite";
import { type Actor, AppError, createEvent, defineMetrics, metricList, SYSTEM_ACTOR } from "@numen/kernel";
import { ManualClock } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { describe, expect, it } from "vitest";
import { createAnalytics } from "./analytics";
import { analyticsMigrations } from "./migrations";

interface TestEvents {
  "shop.registered": { userId: string };
  "shop.signed_in": { userId: string };
  "shop.liked": { kind: string; on: boolean };
}

const metrics = defineMetrics<TestEvents>()({
  registrations: { key: "shop.registrations", label: "注册", description: "新注册", event: "shop.registered" },
  signIns: {
    key: "shop.sign_ins",
    label: "登录人数",
    description: "按人去重",
    event: "shop.signed_in",
    unique: (e) => e.payload.userId,
  },
  likes: {
    key: "shop.likes",
    label: "点赞",
    description: "只算点上",
    event: "shop.liked",
    when: (e) => e.payload.on,
    dimensions: (e) => ({ kind: e.payload.kind }),
  },
  pageviews: { key: "shop.pageviews", label: "浏览", description: "页面浏览" },
});

const VIEWER: Actor = { userId: "00000000-0000-7000-8000-000000000001", client: null };

async function setup(allowed = true) {
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder: analyticsMigrations.folder });
  // 2026-01-01T00:00Z 是东八区的 1 月 1 日 8 点
  const clock = new ManualClock(new Date("2026-01-01T00:00:00Z"));
  const authz = {
    async require() {
      if (!allowed) throw new AppError("forbidden", "auth.forbidden", "没有权限");
    },
  };
  const analytics = createAnalytics({ db, authz, clock, metrics: metricList(metrics) });
  const at = (iso: string) => new Date(iso);
  return { analytics, clock, at };
}

describe("analytics", () => {
  it("事件按声明累计：去重、过滤、维度；重复投递只算一次；按东八区切日期", async () => {
    const { analytics, at } = await setup();
    const registered = createEvent("shop.registered", { userId: "a" }, SYSTEM_ACTOR, at("2026-01-01T15:59:00Z"));
    await analytics.record(registered);
    await analytics.record(registered);
    // 东八区已经是 1 月 2 日
    await analytics.record(createEvent("shop.registered", { userId: "b" }, SYSTEM_ACTOR, at("2026-01-01T16:01:00Z")));
    for (const userId of ["a", "a", "b"]) {
      await analytics.record(createEvent("shop.signed_in", { userId }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z")));
    }
    await analytics.record(
      createEvent("shop.liked", { kind: "skill", on: true }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z")),
    );
    await analytics.record(
      createEvent("shop.liked", { kind: "skill", on: false }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z")),
    );
    await analytics.record(
      createEvent("shop.liked", { kind: "persona", on: true }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z")),
    );
    // 没有指标的事件不留痕迹
    await analytics.record(createEvent("shop.unknown", {}, SYSTEM_ACTOR));

    const range = { from: "2026-01-01", to: "2026-01-02" };
    const series = await analytics.daily(["shop.registrations", "shop.sign_ins", "shop.likes"], range, VIEWER);
    expect(series.map((s) => [s.metric, s.values, s.total])).toEqual([
      ["shop.registrations", [1, 1], 2],
      ["shop.sign_ins", [2, 0], 2],
      ["shop.likes", [2, 0], 2],
    ]);
    expect(await analytics.breakdown("shop.likes", "kind", range, VIEWER)).toEqual([
      { value: "persona", count: 1 },
      { value: "skill", count: 1 },
    ]);
  });

  it("用量计数：按天去重的访客，按维度拆开；事件来的指标不能直接计数，没声明的也不行", async () => {
    const { analytics, clock } = await setup();
    await analytics.counter.count("shop.pageviews", { dimensions: { section: "docs" } });
    await analytics.counter.count("shop.pageviews", { dimensions: { section: "docs" } });
    await analytics.counter.count("shop.pageviews", { dimensions: { section: "home" } });
    clock.advance(86_400);
    await analytics.counter.count("shop.pageviews", { dimensions: { section: "home" } });

    const range = analytics.lastDays(2);
    expect(range).toEqual({ from: "2026-01-01", to: "2026-01-02" });
    const [views] = await analytics.daily(["shop.pageviews"], range, VIEWER);
    expect(views?.values).toEqual([3, 1]);
    expect(await analytics.breakdown("shop.pageviews", "section", range, VIEWER)).toEqual([
      { value: "docs", count: 2 },
      { value: "home", count: 2 },
    ]);

    await expect(analytics.counter.count("shop.registrations")).rejects.toThrow(/来自事件/);
    await expect(analytics.counter.count("shop.nothing")).rejects.toThrow(/没有声明/);
    expect(analytics.previous(range)).toEqual({ from: "2025-12-30", to: "2025-12-31" });
  });

  it("从历史事件重建：清掉旧数再按顺序重放，用量计数不动", async () => {
    const { analytics, at } = await setup();
    await analytics.counter.count("shop.pageviews");
    await analytics.record(createEvent("shop.registered", { userId: "a" }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z")));
    async function* history() {
      for (const userId of ["a", "b", "c"]) {
        yield createEvent("shop.registered", { userId }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z"));
      }
      yield createEvent("shop.signed_in", { userId: "a" }, SYSTEM_ACTOR, at("2026-01-01T02:00:00Z"));
      yield createEvent("shop.signed_in", { userId: "a" }, SYSTEM_ACTOR, at("2026-01-01T03:00:00Z"));
    }
    expect(await analytics.rebuild(history())).toEqual({ events: 5 });
    const range = { from: "2026-01-01", to: "2026-01-01" };
    const series = await analytics.daily(["shop.registrations", "shop.sign_ins", "shop.pageviews"], range, VIEWER);
    expect(series.map((s) => s.total)).toEqual([3, 1, 1]);
  });

  it("看数据要有看板权限", async () => {
    const { analytics } = await setup(false);
    await expect(analytics.daily(["shop.pageviews"], analytics.lastDays(7), VIEWER)).rejects.toThrow("没有权限");
  });
});
