/**
 * releases：模组发版。模组仓库的发版工作流把每个 MC 版本的 jar 直传上来、登记，下载页按发版记录列出。
 * 这是模块唯一的公开入口。
 */
export { CHANNELS, type Channel, outbox as releasesOutbox } from "./db/schema";
export { type ReleasesEvents, releasesEventLabels } from "./events";
export { releasesMetrics } from "./metrics";
export {
  createReleases,
  type PublishInput,
  type ReleaseFileView,
  type Releases,
  type ReleasesDeps,
  type ReleaseTarget,
  type ReleaseView,
  releaseLabel,
  type UploadSlot,
  uploadKey,
} from "./releases";
export { compareDotted } from "./versions";
