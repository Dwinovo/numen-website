/**
 * analytics：访问与下载统计、看板数据。
 * 这是模块唯一的公开入口。业务还没有实现，按里程碑逐步填充；先声明本模块用到的权限。
 */
import { definePermissions } from "@numen/kernel";

export const analyticsPermissions = definePermissions({
  dashboardView: { key: "analytics.view", description: "查看数据看板" },
});
