import type { ContentRef } from "@numen/kernel";

/** engagement 对外发布的事件 */
export interface EngagementEvents {
  /** parentId：所在的顶层评论；replyToId：直接回复的那条评论。顶层评论两个都是 null */
  "engagement.comment_created": {
    commentId: string;
    target: ContentRef;
    parentId: string | null;
    replyToId: string | null;
  };
  /** byModerator：不是作者本人删的 */
  "engagement.comment_deleted": { commentId: string; target: ContentRef; byModerator: boolean };
  /** 点赞、收藏之类：on 为 true 是点上，false 是取消 */
  "engagement.reaction_changed": { target: ContentRef; kind: string; userId: string; on: boolean };
}

export const engagementEventLabels: Record<keyof EngagementEvents, string> = {
  "engagement.comment_created": "发表评论",
  "engagement.comment_deleted": "删除评论",
  "engagement.reaction_changed": "点赞、收藏",
};
