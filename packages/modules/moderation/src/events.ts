import type { ContentRef } from "@numen/kernel";

/** moderation 对外发布的事件。资源、评论等内容的状态由拥有它的模块订阅后自己改。 */
export interface ModerationEvents {
  "moderation.version_approved": { caseId: string; versionId: string; resourceId: string };
  /** automatic：自动检查直接拒绝的，没有经过人工 */
  "moderation.version_rejected": {
    caseId: string;
    versionId: string;
    resourceId: string;
    reason: string;
    automatic: boolean;
  };
  "moderation.content_taken_down": { target: ContentRef; reason: string };
  "moderation.content_restored": { target: ContentRef; reason: string };
  "moderation.content_reported": { reportId: string; target: ContentRef; reason: string };
  /** upheld：举报成立（内容已下架）；否则驳回 */
  "moderation.reports_resolved": { target: ContentRef; upheld: boolean; count: number };
}

export const moderationEventLabels: Record<keyof ModerationEvents, string> = {
  "moderation.version_approved": "审核通过",
  "moderation.version_rejected": "审核拒绝",
  "moderation.content_taken_down": "下架内容",
  "moderation.content_restored": "恢复内容",
  "moderation.content_reported": "举报",
  "moderation.reports_resolved": "处理举报",
};
