/**
 * moderation：审核流水线（自动检查 → 人工审核）、下架和恢复；以后加举报。
 * 这是模块唯一的公开入口。
 */
export { outbox as moderationOutbox } from "./db/schema";
export { type ModerationEvents, moderationEventLabels } from "./events";
export {
  type CaseStatus,
  type CaseSummary,
  createModeration,
  type Moderation,
  type ModerationDeps,
  type QueueFilter,
  type ReviewMaterial,
  type ReviewRecord,
  type ReviewSource,
  type SanctionRecord,
  type Submission,
  type Verdict,
} from "./moderation";
export { moderationPermissions } from "./permissions";
