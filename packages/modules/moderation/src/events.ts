/** moderation 对外发布的事件。资源和版本的状态由 catalog 订阅后自己改。 */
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
  "moderation.resource_taken_down": { resourceId: string; reason: string };
  "moderation.resource_restored": { resourceId: string; reason: string };
}

export const moderationEventLabels: Record<keyof ModerationEvents, string> = {
  "moderation.version_approved": "审核通过",
  "moderation.version_rejected": "审核拒绝",
  "moderation.resource_taken_down": "下架资源",
  "moderation.resource_restored": "恢复资源",
};
