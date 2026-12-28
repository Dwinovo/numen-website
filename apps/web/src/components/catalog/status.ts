import type { ResourceStatus, VersionStatus } from "@numen/catalog";
import type { Tone } from "@/components/ui/blocks";

/** 资源和版本状态的中文名，作者页和后台共用 */
export const RESOURCE_STATUS: Record<ResourceStatus, string> = {
  draft: "未公开",
  listed: "已公开",
  taken_down: "已下架",
};

/** 资源状态的颜色：公开是好的，未公开无所谓，下架是坏的 */
export const RESOURCE_TONE: Record<ResourceStatus, Tone> = {
  draft: "muted",
  listed: "accent",
  taken_down: "danger",
};

export const VERSION_STATUS: Record<VersionStatus, string> = {
  pending_review: "审核中",
  published: "已公开",
  rejected: "未通过",
  withdrawn: "已撤回",
};

/** 版本状态的颜色：公开是好的，审核中在等，被拒是坏的，撤回无所谓 */
export const VERSION_TONE: Record<VersionStatus, Tone> = {
  pending_review: "warning",
  published: "accent",
  rejected: "danger",
  withdrawn: "muted",
};
