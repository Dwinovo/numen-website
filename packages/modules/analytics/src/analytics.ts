import { createHash } from "node:crypto";
import type { Db } from "@numen/db-kit";
import {
  type Actor,
  type Authorizer,
  type Clock,
  type DomainEvent,
  type MetricDefinition,
  systemClock,
  type UsageCounter,
} from "@numen/kernel";
import { and, between, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { countedEvent, type Dimensions, metricDaily, metricUnique } from "./db/schema";
import { analyticsPermissions } from "./permissions";

export interface AnalyticsDeps {
  db: Db;
  authz: Authorizer;
  /** 各模块声明的指标（kernel 的 defineMetrics），组装入口汇总后传进来 */
  metrics: readonly MetricDefinition[];
  clock?: Clock;
  /** 按哪个时区切分日期 */
  timeZone?: string;
}

/** 闭区间的两个日期，YYYY-MM-DD */
export interface DayRange {
  from: string;
  to: string;
}

export interface DailySeries {
  metric: string;
  /** 和 days 一一对应，没有数据的日子是 0 */
  values: number[];
  total: number;
}

export interface BreakdownRow {
  /** 这个维度的值；事件里没有这个维度的记为空字符串 */
  value: string;
  count: number;
}

/** 去重用的计数会保留几天：只需要覆盖「今天」，多留一天给跨零点的请求 */
const UNIQUE_RETENTION_DAYS = 2;
/** 已计事件保留几天：要比发件箱重新投递的时间长 */
const EVENT_RETENTION_DAYS = 14;
const DAY_MS = 86_400_000;
const DIMENSION_NAME = /^[a-z][a-z0-9_]{0,31}$/;

const digest = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 32);

/**
 * 统计：把各模块声明的指标按天累计，看板按日期和维度查。
 * 领域事件来的指标在事件投递时累计（record，按事件 ID 去重），也能从历史事件整体重建（rebuild）；
 * 用量计数（浏览、下载）由模块直接调 count。这里不认识任何具体指标，加指标只改声明它的模块。
 */
export function createAnalytics({
  db,
  authz,
  metrics,
  clock = systemClock,
  timeZone = "Asia/Shanghai",
}: AnalyticsDeps) {
  const byKey = new Map(metrics.map((m) => [m.key, m]));
  if (byKey.size !== metrics.length) throw new Error("有重复的指标名");
  const byEvent = new Map<string, MetricDefinition[]>();
  for (const m of metrics) if (m.event) byEvent.set(m.event, [...(byEvent.get(m.event) ?? []), m]);
  const eventMetricKeys = metrics.filter((m) => m.event).map((m) => m.key);

  const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const dayOf = (at: Date) => dayFormat.format(at);

  type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

  /** 累计一次。unique 给了就先登记，当天见过就不算 */
  async function add(tx: Tx | Db, metric: string, day: string, dimensions: Dimensions, unique?: string | null) {
    if (unique != null) {
      const [seen] = await tx
        .insert(metricUnique)
        .values({ metric, day, dimensions, hash: digest(unique) })
        .onConflictDoNothing()
        .returning({ hash: metricUnique.hash });
      if (!seen) return;
    }
    await tx
      .insert(metricDaily)
      .values({ metric, day, dimensions, value: 1 })
      .onConflictDoUpdate({
        target: [metricDaily.metric, metricDaily.day, metricDaily.dimensions],
        set: { value: sql`${metricDaily.value} + 1` },
      });
  }

  async function apply(tx: Tx, event: DomainEvent) {
    const day = dayOf(event.occurredAt);
    for (const m of byEvent.get(event.type) ?? []) {
      if (m.when && !m.when(event)) continue;
      await add(tx, m.key, day, m.dimensions?.(event) ?? {}, m.unique?.(event));
    }
  }

  async function requireView(actor: Actor) {
    if (actor.userId !== null) await authz.require(actor.userId, analyticsPermissions.dashboardView.key);
  }

  /** from 到 to 的每一天 */
  function daysOf({ from, to }: DayRange): string[] {
    const days: string[] = [];
    for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += DAY_MS) {
      days.push(new Date(t).toISOString().slice(0, 10));
    }
    return days;
  }

  const counter: UsageCounter = {
    async count(metricKey, options = {}) {
      const m = byKey.get(metricKey);
      if (!m) throw new Error(`没有声明指标 ${metricKey}`);
      if (m.event) throw new Error(`指标 ${metricKey} 来自事件 ${m.event}，不能直接计数`);
      await add(db, metricKey, dayOf(clock.now()), options.dimensions ?? {}, options.unique);
    },
  };

  return {
    /** 声明了哪些指标：看板显示名字和说明 */
    metrics: (): readonly MetricDefinition[] => metrics,

    /** 给模块注入的用量计数 */
    counter,

    /** 今天（按统计时区）往前 n 天的日期范围，含今天 */
    lastDays(n: number): DayRange {
      const to = dayOf(clock.now());
      const from = new Date(Date.parse(`${to}T00:00:00Z`) - (n - 1) * DAY_MS).toISOString().slice(0, 10);
      return { from, to };
    },

    /** 紧挨在这个范围前面、一样长的范围（算环比） */
    previous(range: DayRange): DayRange {
      const length = daysOf(range).length;
      const to = new Date(Date.parse(`${range.from}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
      const from = new Date(Date.parse(`${to}T00:00:00Z`) - (length - 1) * DAY_MS).toISOString().slice(0, 10);
      return { from, to };
    },

    days: daysOf,

    /** 订阅所有领域事件：按声明累计。重复投递的事件只算一次 */
    async record(event: DomainEvent): Promise<void> {
      if (!byEvent.has(event.type)) return;
      await db.transaction(async (tx) => {
        const [fresh] = await tx
          .insert(countedEvent)
          .values({ id: event.id, occurredAt: event.occurredAt })
          .onConflictDoNothing()
          .returning({ id: countedEvent.id });
        if (fresh) await apply(tx, event);
      });
    },

    /**
     * 从历史事件（操作日志）整体重建事件来的指标：清掉它们再按时间顺序重放一遍。
     * 加了新指标、改了算法以后跑；用量计数不受影响
     */
    async rebuild(events: AsyncIterable<DomainEvent>): Promise<{ events: number }> {
      let n = 0;
      await db.transaction(async (tx) => {
        if (eventMetricKeys.length > 0) {
          await tx.delete(metricDaily).where(inArray(metricDaily.metric, eventMetricKeys));
          await tx.delete(metricUnique).where(inArray(metricUnique.metric, eventMetricKeys));
        }
        await tx.delete(countedEvent);
        for await (const event of events) {
          if (!byEvent.has(event.type)) continue;
          await tx.insert(countedEvent).values({ id: event.id, occurredAt: event.occurredAt }).onConflictDoNothing();
          await apply(tx, event);
          n++;
        }
      });
      return { events: n };
    },

    /** 清掉过期的去重记录（定时任务调用） */
    async prune(): Promise<void> {
      const now = clock.now();
      const keepFrom = dayOf(new Date(now.getTime() - (UNIQUE_RETENTION_DAYS - 1) * DAY_MS));
      await db.delete(metricUnique).where(lt(metricUnique.day, keepFrom));
      await db
        .delete(countedEvent)
        .where(lt(countedEvent.occurredAt, new Date(now.getTime() - EVENT_RETENTION_DAYS * DAY_MS)));
    },

    /** 几个指标在这个范围里每天的数（所有维度加起来） */
    async daily(metricKeys: readonly string[], range: DayRange, actor: Actor): Promise<DailySeries[]> {
      await requireView(actor);
      const days = daysOf(range);
      const rows =
        metricKeys.length === 0
          ? []
          : await db
              .select({
                metric: metricDaily.metric,
                day: metricDaily.day,
                value: sql<number>`sum(${metricDaily.value})::bigint`,
              })
              .from(metricDaily)
              .where(and(inArray(metricDaily.metric, [...metricKeys]), between(metricDaily.day, range.from, range.to)))
              .groupBy(metricDaily.metric, metricDaily.day);
      return metricKeys.map((metric) => {
        const byDay = new Map(rows.filter((r) => r.metric === metric).map((r) => [r.day, Number(r.value)]));
        const values = days.map((d) => byDay.get(d) ?? 0);
        return { metric, values, total: values.reduce((a, b) => a + b, 0) };
      });
    },

    /** 一个指标在这个范围里按某个维度拆开，从多到少 */
    async breakdown(
      metricKey: string,
      dimension: string,
      range: DayRange,
      actor: Actor,
      limit = 20,
    ): Promise<BreakdownRow[]> {
      await requireView(actor);
      // 分组和排序要是同一个表达式，维度名只能直接写进语句（不能是参数），所以先检查
      if (!DIMENSION_NAME.test(dimension)) throw new Error(`维度名不对：${dimension}`);
      const value = sql<string>`coalesce(${metricDaily.dimensions} ->> ${sql.raw(`'${dimension}'`)}, '')`;
      const total = sql<number>`sum(${metricDaily.value})::bigint`;
      const rows = await db
        .select({ value, count: total })
        .from(metricDaily)
        .where(and(eq(metricDaily.metric, metricKey), between(metricDaily.day, range.from, range.to)))
        .groupBy(value)
        .orderBy(desc(total), value)
        .limit(limit);
      return rows.map((r) => ({ value: r.value, count: Number(r.count) }));
    },
  };
}

export type Analytics = ReturnType<typeof createAnalytics>;
