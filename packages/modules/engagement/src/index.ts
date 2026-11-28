/**
 * engagement：点赞、收藏、评论、下载计数。
 * 这是模块唯一的公开入口。业务还没有实现，按里程碑逐步填充；先声明本模块用到的权限。
 */
import { definePermissions } from "@numen/kernel";

export const engagementPermissions = definePermissions({
  commentCreate: { key: "comment.create", description: "发表评论" },
  commentModerate: { key: "comment.moderate", description: "删除任何人的评论" },
  reactionCreate: { key: "reaction.create", description: "点赞、收藏" },
});
