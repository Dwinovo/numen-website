import { type CatalogEvents, catalogEventLabels } from "@numen/catalog";
import { type EngagementEvents, engagementEventLabels } from "@numen/engagement";
import { type IdentityEvents, identityEventLabels } from "@numen/identity";
import { type ModerationEvents, moderationEventLabels } from "@numen/moderation";
import { type ReleasesEvents, releasesEventLabels } from "@numen/releases";

/** 站上所有模块发布的事件。加了发布事件的模块，把它的事件表并进来 */
export type AppEvents = IdentityEvents & CatalogEvents & ModerationEvents & EngagementEvents & ReleasesEvents;

/** 事件的中文名，操作日志页面显示用；由各模块自己声明 */
export const EVENT_LABELS: Readonly<Record<string, string>> = {
  ...identityEventLabels,
  ...catalogEventLabels,
  ...moderationEventLabels,
  ...engagementEventLabels,
  ...releasesEventLabels,
};
