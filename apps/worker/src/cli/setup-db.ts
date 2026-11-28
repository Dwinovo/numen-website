import { createContainer } from "@numen/composition";
import { setupDatabase } from "@numen/composition/setup";

/** 部署时执行：数据库迁移 + 同步权限和内置角色。可以重复执行。 */
const container = createContainer();
try {
  const result = await setupDatabase(container);
  console.info("[setup-db] migrations applied");
  console.info(`[setup-db] permissions added: ${result.added.join(", ") || "none"}`);
  console.info(`[setup-db] permissions deprecated: ${result.deprecated.join(", ") || "none"}`);
  console.info(`[setup-db] roles created: ${result.createdRoles.join(", ") || "none"}`);
} finally {
  await container.close();
}
