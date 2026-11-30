import { createContainer } from "@numen/composition";
import { SYSTEM_ACTOR } from "@numen/kernel";

/**
 * 在服务器上直接给用户授角色，主要用来设第一个超级管理员（之后在后台操作）。
 *   pnpm --filter @numen/worker grant-role <用户名> <角色 key>
 *   pnpm --filter @numen/worker grant-role <用户名> <角色 key> --revoke
 */
const [username, roleKey, flag] = process.argv.slice(2);
if (!username || !roleKey) {
  console.error("用法：grant-role <用户名> <角色 key> [--revoke]");
  process.exit(2);
}

const container = createContainer();
try {
  const profile = await container.identity.accounts.profileByUsername(username);
  if (!profile) throw new Error(`用户 ${username} 不存在`);
  const input = { userId: profile.userId, roleKey };
  if (flag === "--revoke") await container.identity.authorization.revokeRole(input, SYSTEM_ACTOR);
  else await container.identity.authorization.grantRole(input, SYSTEM_ACTOR);
  const roles = await container.identity.authorization.rolesOf(profile.userId);
  console.info(`${username} 现在的角色：${roles.map((r) => r.key).join(", ")}`);
} finally {
  await container.close();
}
