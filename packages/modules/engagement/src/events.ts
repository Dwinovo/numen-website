import type { ContentRef } from "@numen/kernel";

/** engagement 对外发布的事件 */
export interface EngagementEvents {
  "engagement.comment_created": { commentId: string; target: ContentRef; parentId: string | null };
  /** byModerator：不是作者本人删的 */
  "engagement.comment_deleted": { commentId: string; target: ContentRef; byModerator: boolean };
}

export const engagementEventLabels: Record<keyof EngagementEvents, string> = {
  "engagement.comment_created": "发表评论",
  "engagement.comment_deleted": "删除评论",
};
