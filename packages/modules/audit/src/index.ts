/**
 * audit：操作日志。订阅全部领域事件记录下来，管理后台按人、按模块、按内容查询。
 * 这是模块唯一的公开入口。
 */
export { type Audit, type AuditDeps, type AuditEntry, type AuditQuery, createAudit } from "./audit";
export { auditPermissions } from "./permissions";
