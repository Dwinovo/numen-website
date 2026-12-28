import { defineMetrics } from "@numen/kernel";
import type { EngagementEvents } from "./events";

/** engagement 的统计指标（kernel 的 defineMetrics），数据看板显示 */
export const engagementMetrics = defineMetrics<EngagementEvents>()({
  comments: {
    key: "engagement.comments",
    label: "评论",
    description: "新发表的评论和回复",
    event: "engagement.comment_created",
    dimensions: (e) => ({ type: e.payload.target.type }),
  },
  reactions: {
    key: "engagement.reactions",
    label: "点赞、收藏",
    description: "新点上的点赞、收藏（取消不减）；维度 kind 是哪种互动",
    event: "engagement.reaction_changed",
    when: (e) => e.payload.on,
    dimensions: (e) => ({ kind: e.payload.kind }),
  },
});
