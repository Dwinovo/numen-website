/**
 * publishing：发布新资源和新版本。检查文件、打包、存进对象存储，再交给 catalog 记录；
 * 公开还是等审核由注入的审核策略决定。
 * 这是模块唯一的公开入口。
 */
import { definePermissions } from "@numen/kernel";

export type { UploadedFile } from "./files";
export {
  createPublishing,
  type Publishing,
  type PublishingDeps,
  type PublishResult,
  type ReviewPolicy,
} from "./publishing";

export const publishingPermissions = definePermissions({
  resourcePublish: { key: "resource.publish", description: "发布技能、人设和插件链接（先审后发）" },
  reviewFastTrack: { key: "review.fast_track", description: "新版本走快速审核" },
});
