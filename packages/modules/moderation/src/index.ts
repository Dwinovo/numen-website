/**
 * moderation：审核流水线、举报、下架、封禁。
 * 这是模块唯一的公开入口。业务还没有实现，按里程碑逐步填充；先声明本模块用到的权限。
 */
import { definePermissions } from "@numen/kernel";

export const moderationPermissions = definePermissions({
  reviewView: { key: "review.view", description: "查看审核队列" },
  reviewDecide: { key: "review.decide", description: "审核通过或拒绝" },
  reportHandle: { key: "report.handle", description: "处理举报" },
  resourceTakedown: { key: "resource.takedown", description: "下架已公开的资源" },
});
