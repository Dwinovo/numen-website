import type { CaseStatus } from "@numen/moderation";

export const CASE_STATUS: Record<CaseStatus, string> = {
  screening: "自动检查中",
  pending: "待审核",
  approved: "已通过",
  rejected: "已拒绝",
  withdrawn: "作者已撤回",
};

export const VERDICT: Record<"pass" | "flag" | "reject", string> = {
  pass: "通过",
  flag: "需要重点看",
  reject: "拒绝",
};

/** 后台列表的时间：精确到分钟 */
export const formatTime = (date: Date) =>
  new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short", hour12: false }).format(date);
