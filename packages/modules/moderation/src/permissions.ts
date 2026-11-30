import { definePermissions } from "@numen/kernel";

export const moderationPermissions = definePermissions({
  reviewView: { key: "review.view", description: "查看审核队列" },
  reviewDecide: { key: "review.decide", description: "审核通过或拒绝" },
  reportHandle: { key: "report.handle", description: "处理举报" },
  resourceTakedown: { key: "resource.takedown", description: "下架、恢复资源" },
});
