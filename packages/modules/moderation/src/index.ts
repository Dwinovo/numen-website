/**
 * moderation：版本审核流水线（自动检查 → 人工审核）、内容的下架和恢复、举报。
 * 这是模块唯一的公开入口。
 */
export type { Paged } from "./context";
export { outbox as moderationOutbox } from "./db/schema";
export { type ModerationEvents, moderationEventLabels } from "./events";
export { moderationMetrics } from "./metrics";
export { createModeration, type Moderation, type ModerationDeps } from "./moderation";
export { moderationPermissions } from "./permissions";
export type { ReportEntry, ReportFilter, ReportGroup, ReportReason, ReportStatus } from "./reports";
export type {
  CaseStatus,
  CaseSummary,
  QueueFilter,
  ReviewMaterial,
  ReviewRecord,
  ReviewSource,
  Submission,
  Verdict,
} from "./review";
export type { SanctionAction, SanctionRecord } from "./sanctions";
