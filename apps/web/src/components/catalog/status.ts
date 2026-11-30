import type { ResourceStatus, VersionStatus } from "@numen/catalog";

/** 资源和版本状态的中文名，作者页和后台共用 */
export const RESOURCE_STATUS: Record<ResourceStatus, string> = {
  draft: "未公开",
  listed: "已公开",
  taken_down: "已下架",
};

export const VERSION_STATUS: Record<VersionStatus, string> = {
  pending_review: "审核中",
  published: "已公开",
  rejected: "未通过",
  withdrawn: "已撤回",
};
