import { definePermissions } from "@numen/kernel";

export const analyticsPermissions = definePermissions({
  dashboardView: { key: "analytics.view", description: "查看数据看板" },
});
