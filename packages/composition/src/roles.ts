import { analyticsPermissions } from "@numen/analytics";
import { auditPermissions } from "@numen/audit";
import { engagementPermissions } from "@numen/engagement";
import { identityPermissions, type RoleDefinition } from "@numen/identity";
import type { PermissionDefinition } from "@numen/kernel";
import { moderationPermissions } from "@numen/moderation";
import { publishingPermissions } from "@numen/publishing";

/** 所有模块声明的权限。加新模块时把它的权限加进来。 */
export const PERMISSIONS: readonly PermissionDefinition[] = [
  identityPermissions,
  publishingPermissions,
  moderationPermissions,
  engagementPermissions,
  analyticsPermissions,
  auditPermissions,
].flatMap((group) => Object.values(group));

const keys = (...groups: Record<string, PermissionDefinition>[]) =>
  groups.flatMap((g) => Object.values(g).map((p) => p.key));

export const DEFAULT_ROLE_KEY = "user";

/**
 * 内置角色的初始权限。一个人可以有多个角色，权限取并集，所以审核员不用重复列普通用户的权限。
 * 这里只是初始值：角色建好后以后台的配置为准，只有新出现的权限会按这里补到对应角色上。
 */
export const BUILTIN_ROLES: readonly RoleDefinition[] = [
  {
    key: DEFAULT_ROLE_KEY,
    name: "用户",
    description: "所有注册用户",
    permissions: [
      publishingPermissions.resourcePublish.key,
      moderationPermissions.reportCreate.key,
      engagementPermissions.commentCreate.key,
      engagementPermissions.reactionCreate.key,
    ],
  },
  {
    key: "trusted_author",
    name: "可信作者",
    description: "新版本走快速审核",
    permissions: [publishingPermissions.reviewFastTrack.key],
  },
  {
    key: "moderator",
    name: "审核员",
    description: "审核内容、处理举报",
    permissions: [
      moderationPermissions.reviewView.key,
      moderationPermissions.reviewDecide.key,
      moderationPermissions.reportHandle.key,
      engagementPermissions.commentModerate.key,
    ],
  },
  {
    key: "admin",
    name: "管理员",
    description: "下架、封禁、看数据看板和操作日志",
    permissions: [
      ...keys(moderationPermissions, analyticsPermissions, auditPermissions),
      engagementPermissions.commentModerate.key,
      identityPermissions.userView.key,
      identityPermissions.userBan.key,
      identityPermissions.roleAssign.key,
    ],
  },
  {
    key: "super_admin",
    name: "超级管理员",
    description: "全部权限，包括修改角色和权限",
    permissions: PERMISSIONS.map((p) => p.key),
  },
];
