import { definePermissions } from "@numen/kernel";

export const moderationPermissions = definePermissions({
  reviewView: { key: "review.view", description: "查看审核队列" },
  reviewDecide: { key: "review.decide", description: "审核通过或拒绝" },
  reportCreate: { key: "report.create", description: "举报违规内容" },
  reportHandle: { key: "report.handle", description: "处理举报（驳回；成立并下架还要有下架权限）" },
  contentTakedown: { key: "content.takedown", description: "下架、恢复内容（资源、评论）" },
});
