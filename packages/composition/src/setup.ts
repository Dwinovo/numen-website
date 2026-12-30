import { analyticsMigrations } from "@numen/analytics/migrations";
import { auditMigrations } from "@numen/audit/migrations";
import { catalogMigrations } from "@numen/catalog/migrations";
import { engagementMigrations } from "@numen/engagement/migrations";
import { identityMigrations } from "@numen/identity/migrations";
import { type ModuleMigrations, runMigrations } from "@numen/infra";
import { moderationMigrations } from "@numen/moderation/migrations";
import { notificationMigrations } from "@numen/notification/migrations";
import { releasesMigrations } from "@numen/releases/migrations";
import { OFFICIAL_ACCOUNT } from "./content";
import type { Container } from "./index";
import { BUILTIN_ROLES, PERMISSIONS } from "./roles";

/** 各模块的迁移，按依赖顺序排。 */
const MIGRATIONS: readonly ModuleMigrations[] = [
  identityMigrations,
  catalogMigrations,
  moderationMigrations,
  engagementMigrations,
  notificationMigrations,
  auditMigrations,
  releasesMigrations,
  analyticsMigrations,
];

/**
 * 部署时执行，可以重复执行：数据库迁移；同步权限、内置角色；确保官方系统账号存在。
 */
export async function setupDatabase(container: Container) {
  await runMigrations(container.database, MIGRATIONS);
  await container.identity.game.register();
  const rbac = await container.identity.authorization.syncCatalog(PERMISSIONS, BUILTIN_ROLES);
  await container.identity.accounts.ensureSystemAccount(OFFICIAL_ACCOUNT);
  return rbac;
}

export { BUILTIN_ROLES, PERMISSIONS };
