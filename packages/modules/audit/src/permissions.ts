import { definePermissions } from "@numen/kernel";

export const auditPermissions = definePermissions({
  logView: { key: "audit.view", description: "查询操作日志" },
});
