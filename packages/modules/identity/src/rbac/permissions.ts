import { definePermissions } from "@numen/kernel";

/** identity 自己的权限。别的模块在各自的 index.ts 里声明自己的。 */
export const identityPermissions = definePermissions({
  userView: { key: "user.view", description: "查看用户列表和用户详情（含手机号脱敏信息）" },
  userBan: { key: "user.ban", description: "封禁、解封用户" },
  roleAssign: { key: "role.assign", description: "给用户授予或撤销角色（只能授予自己拥有全部权限的角色）" },
  roleManage: { key: "role.manage", description: "新建、修改、删除角色及其权限" },
});
