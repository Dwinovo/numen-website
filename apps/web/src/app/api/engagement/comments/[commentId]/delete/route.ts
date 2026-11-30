import { container } from "@/server/container";
import { mutation } from "@/server/http";

/** 删除评论：作者本人或有管理评论权限的人 */
export const POST = mutation<{ commentId: string }>(async ({ params, actor }) => {
  await container().engagement.comments.remove(params.commentId, actor);
});
