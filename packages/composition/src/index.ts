import { createCatalogModule } from "@numen/catalog";
import { createIdentityModule } from "@numen/identity";
import {
  createDatabase,
  createEmailSender,
  createObjectStorage,
  createRedis,
  createSmsSender,
  type Env,
  loadEnv,
  RedisRateLimiter,
  RedisTtlStore,
} from "@numen/infra";
import { createNotificationModule } from "@numen/notification";
import { createPublishing } from "@numen/publishing";
import { LICENSES, RESOURCE_KINDS } from "./content";
import { DEFAULT_ROLE_KEY } from "./roles";

export const SITE_NAME = "言出法随";

/**
 * 组装入口：唯一同时认识「模块」和「基础设施实现」的地方。
 * 模块之间的依赖也在这里接线，例如 identity 发验证码 → notification 发短信。
 * 以后把某个模块拆成独立服务，只要在这里把它换成远程调用的同名接口。
 */
export function createContainer(env: Env = loadEnv()) {
  const database = createDatabase(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);
  const store = new RedisTtlStore(redis);
  const rateLimiter = new RedisRateLimiter(redis);

  const notification = createNotificationModule({
    sms: createSmsSender(env),
    email: createEmailSender(env),
    siteName: SITE_NAME,
  });

  const identity = createIdentityModule({
    db: database.db,
    store,
    rateLimiter,
    verificationSecret: env.VERIFICATION_CODE_SECRET,
    sendCode: (phone, code, ttl) => notification.sendVerificationCode(phone, code, ttl),
    auth: {
      secret: env.AUTH_SECRET,
      siteUrl: env.SITE_URL,
      clientIpHeader: env.CLIENT_IP_HEADER,
      secureCookies: env.SITE_URL.startsWith("https://"),
    },
    sendPasswordResetLink: (email, link, ttl) => notification.sendPasswordResetLink(email, link, ttl),
    sendEmailVerificationLink: (email, link) => notification.sendEmailVerificationLink(email, link),
    defaultRoleKey: DEFAULT_ROLE_KEY,
  });

  const storage = createObjectStorage(env);
  const catalog = createCatalogModule({
    db: database.db,
    kinds: RESOURCE_KINDS,
    store,
    storage,
    licenses: LICENSES,
  });
  const publishing = createPublishing({
    catalog,
    storage,
    // 现在：官方系统账号发布的直接公开，其余进审核队列。审核模块做好后由它提供策略
    reviewPolicy: async ({ authorId }) =>
      (await identity.accounts.authorsByIds([authorId])).get(authorId)?.official ? "publish" : "review",
  });

  return {
    env,
    database,
    redis,
    notification,
    identity,
    catalog,
    publishing,
    async close() {
      await Promise.allSettled([database.close(), redis.quit()]);
    },
  };
}

export type Container = ReturnType<typeof createContainer>;
