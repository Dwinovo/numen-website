import { definePermissions } from "@numen/kernel";

export const engagementPermissions = definePermissions({
  commentCreate: { key: "comment.create", description: "发表评论" },
  commentModerate: { key: "comment.moderate", description: "删除任何人的评论" },
  reactionCreate: { key: "reaction.create", description: "点赞、收藏" },
});
