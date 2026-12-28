/**
 * analytics：统计。各模块声明的指标（kernel 的 defineMetrics）按天累计，管理后台的数据看板从这里查。
 * 这是模块唯一的公开入口。
 */
export {
  type Analytics,
  type AnalyticsDeps,
  type BreakdownRow,
  createAnalytics,
  type DailySeries,
  type DayRange,
} from "./analytics";
export { analyticsPermissions } from "./permissions";
