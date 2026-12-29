/**
 * releases：模组发版和实时构建。模组仓库的工作流把每个 MC 版本的 jar 直传上来、登记，下载页按记录列出。
 * 这是模块唯一的公开入口。
 */
export {
  BUILD_CHANNELS,
  type BuildChannel,
  CHANNELS,
  type Channel,
  isBuildChannel,
  outbox as releasesOutbox,
  RELEASE_CHANNELS,
  type ReleaseChannel,
} from "./db/schema";
export { type ReleasesEvents, releasesEventLabels } from "./events";
export { releasesMetrics } from "./metrics";
export {
  BUILDS_KEPT,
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
