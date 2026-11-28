/**
 * audit：操作日志。
 * 这是模块唯一的公开入口。业务还没有实现，按里程碑逐步填充；先声明本模块用到的权限。
 */
import { definePermissions } from "@numen/kernel";

export const auditPermissions = definePermissions({
  logView: { key: "audit.view", description: "查询操作日志" },
});
