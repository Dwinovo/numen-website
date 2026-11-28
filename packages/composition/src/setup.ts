import { identityMigrations } from "@numen/identity/migrations";
import { type ModuleMigrations, runMigrations } from "@numen/infra";
import type { Container } from "./index";
import { BUILTIN_ROLES, PERMISSIONS } from "./roles";

/** 各模块的迁移，按依赖顺序排。 */
const MIGRATIONS: readonly ModuleMigrations[] = [identityMigrations];

/** 部署时执行：数据库迁移 + 同步权限和内置角色。可以重复执行。 */
export async function setupDatabase(container: Container) {
  await runMigrations(container.database, MIGRATIONS);
  return container.identity.authorization.syncCatalog(PERMISSIONS, BUILTIN_ROLES);
}

export { BUILTIN_ROLES, PERMISSIONS };
