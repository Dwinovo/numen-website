import { definePermissions } from "@numen/kernel";

export const publishingPermissions = definePermissions({
  resourcePublish: { key: "resource.publish", description: "发布技能、人设和插件链接（先审后发）" },
  reviewFastTrack: { key: "review.fast_track", description: "新版本走快速审核" },
});
