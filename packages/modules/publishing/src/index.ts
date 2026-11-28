/**
 * publishing：上传、格式校验、版本创建。
 * 这是模块唯一的公开入口。业务还没有实现，按里程碑逐步填充；先声明本模块用到的权限。
 */
import { definePermissions } from "@numen/kernel";

export const publishingPermissions = definePermissions({
  resourcePublish: { key: "resource.publish", description: "发布技能、人设和插件链接（先审后发）" },
  reviewFastTrack: { key: "review.fast_track", description: "新版本走快速审核" },
});
