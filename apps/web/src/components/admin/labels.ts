import type { CaseStatus, ReportStatus, Verdict } from "@numen/moderation";
import type { Tone } from "@/components/ui/blocks";

export const CASE_STATUS: Record<CaseStatus, string> = {
  screening: "自动检查中",
  pending: "待审核",
  approved: "已通过",
  rejected: "已拒绝",
  withdrawn: "作者已撤回",
};

/** 审核状态的颜色：在等的、好的、坏的、无所谓的 */
export const CASE_TONE: Record<CaseStatus, Tone> = {
  screening: "info",
  pending: "warning",
  approved: "accent",
  rejected: "danger",
  withdrawn: "muted",
};

export const VERDICT: Record<Verdict, string> = {
  pass: "通过",
  flag: "需要重点看",
  reject: "拒绝",
};

export const VERDICT_TONE: Record<Verdict, Tone> = { pass: "accent", flag: "warning", reject: "danger" };

export const REPORT_STATUS: Record<ReportStatus, string> = {
  open: "待处理",
  upheld: "成立，已下架",
  dismissed: "已驳回",
};

export const REPORT_TONE: Record<ReportStatus, Tone> = { open: "warning", upheld: "danger", dismissed: "muted" };

/** 后台列表的时间：精确到分钟 */
export const formatTime = (date: Date) =>
  new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short", hour12: false }).format(date);

const integer = new Intl.NumberFormat("zh-CN");
const compact = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });

/** 看板上的数：一万以下写全，再大用「1.2万」 */
export const formatNumber = (n: number) => (Math.abs(n) < 10_000 ? integer.format(n) : compact.format(n));

/** 和上一个时间段比的变化：上期是 0 时没法算百分比，返回 null */
export function changeOf(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}

export const formatChange = (change: number) =>
  change === 0 ? "持平" : `${change > 0 ? "+" : ""}${(change * 100).toFixed(Math.abs(change) < 0.1 ? 1 : 0)}%`;

/** 统计里的日期（YYYY-MM-DD）写成「12月28日」 */
export const formatDay = (day: string) => `${Number(day.slice(5, 7))}月${Number(day.slice(8, 10))}日`;

/** 多久以前：「3 分钟前」「2 天前」 */
export function formatAgo(date: Date, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - date.getTime()) / 60_000));
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.round(hours / 24)} 天前`;
}
