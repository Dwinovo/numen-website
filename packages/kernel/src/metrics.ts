import type { DomainEvent, EventMap } from "./events";

/**
 * 统计指标。每个指标按天累计一个数，可以带几个维度（如 { kind: "skill" }、{ mc: "1.21.1", loader: "fabric" }），
 * 看板按维度拆开看。指标由产生数据的模块自己声明，analytics 只负责记、汇总和查，不认识任何具体指标。
 *
 * 数据有两种来源，落进同一张表：
 * - 领域事件（注册、发布、审核……）：声明 `event`，事件经发件箱投递时自动累计；可以从操作日志里的历史事件重建。
 * - 用量计数（浏览、下载）：量大、不进发件箱和操作日志，由模块通过 `UsageCounter` 直接计数。
 */
export interface MetricDefinition {
  key: string;
  /** 看板上显示的名字 */
  label: string;
  /** 一句话说明怎么算的，看板上悬停显示 */
  description: string;
  /** 来自这个领域事件；不给就是用量计数 */
  event?: string;
  // 下面三个写成方法：各模块声明时参数是自己事件的具体类型，汇总成 MetricDefinition 时才能放进同一个列表
  /** 这条事件要不要算（比如只算点上、不算取消） */
  when?(event: DomainEvent): boolean;
  /** 从事件里取维度 */
  dimensions?(event: DomainEvent): Record<string, string>;
  /** 同一天里同一个值只算一次（比如按用户去重的登录人数） */
  unique?(event: DomainEvent): string | null;
}

type EventOf<E extends EventMap, K extends keyof E> = DomainEvent<K & string, E[K]>;

/** 一个来自领域事件的指标，按事件名推出 payload 的类型 */
export type EventMetric<E extends EventMap> = {
  [K in keyof E & string]: Omit<MetricDefinition, "event" | "when" | "dimensions" | "unique"> & {
    event: K;
    when?: (event: EventOf<E, K>) => boolean;
    dimensions?: (event: EventOf<E, K>) => Record<string, string>;
    unique?: (event: EventOf<E, K>) => string | null;
  };
}[keyof E & string];

/** 一个用量计数指标 */
export type UsageMetric = Omit<MetricDefinition, "event" | "when" | "dimensions" | "unique">;

/**
 * 模块声明自己的指标：`defineMetrics<CatalogEvents>()({ downloads: {...}, published: { event: "catalog.version_published", ... } })`。
 * 事件指标的回调按事件名拿到正确的 payload 类型；返回的对象按名字引用（计数时用 `metrics.downloads.key`）
 */
export const defineMetrics =
  <E extends EventMap>() =>
  <const T extends Record<string, EventMetric<E> | UsageMetric>>(defs: T): T =>
    defs;

/** 所有声明的指标，组装入口把各模块的合在一起交给 analytics */
export const metricList = (...groups: Record<string, MetricDefinition>[]): MetricDefinition[] =>
  groups.flatMap((g) => Object.values(g));

/** 用量计数：模块在浏览、下载这类高频动作发生时调用。由 analytics 实现、组装入口注入 */
export interface UsageCounter {
  count(
    metricKey: string,
    options?: {
      dimensions?: Record<string, string>;
      /** 同一天里同一个值只算一次，如访客的指纹 */
      unique?: string;
    },
  ): Promise<void>;
}
