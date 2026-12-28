import { defineMetrics } from "@numen/kernel";
import type { ModerationEvents } from "./events";

/** moderation 的统计指标（kernel 的 defineMetrics），数据看板显示 */
export const moderationMetrics = defineMetrics<ModerationEvents>()({
  approvals: {
    key: "moderation.approvals",
    label: "审核通过",
    description: "审核通过的版本",
    event: "moderation.version_approved",
  },
  rejections: {
    key: "moderation.rejections",
    label: "审核拒绝",
    description: "被拒绝的版本；维度 by 区分自动检查（auto）和人工（manual）",
    event: "moderation.version_rejected",
    dimensions: (e) => ({ by: e.payload.automatic ? "auto" : "manual" }),
  },
  reports: {
    key: "moderation.reports",
    label: "举报",
    description: "收到的举报，按举报原因和内容类型拆开",
    event: "moderation.content_reported",
    dimensions: (e) => ({ reason: e.payload.reason, type: e.payload.target.type }),
  },
  takedowns: {
    key: "moderation.takedowns",
    label: "下架",
    description: "被下架的内容",
    event: "moderation.content_taken_down",
    dimensions: (e) => ({ type: e.payload.target.type }),
  },
});
