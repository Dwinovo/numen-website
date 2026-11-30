import { createAudit } from "@numen/audit";
import { catalogOutbox, createCatalogModule } from "@numen/catalog";
import { createOutboxRelay } from "@numen/db-kit";
import { createIdentityModule, identityOutbox } from "@numen/identity";
import {
  createContentScanners,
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
import { InProcessEventBus } from "@numen/kernel";
import { createModeration, moderationOutbox } from "@numen/moderation";
import { createNotificationModule } from "@numen/notification";
import { createPublishing } from "@numen/publishing";
import { LICENSES, RESOURCE_KINDS } from "./content";
import type { AppEvents } from "./events";
import { DEFAULT_ROLE_KEY } from "./roles";
import { wireEvents } from "./wiring";

export const SITE_NAME = "言出法随";

/**
 * 组装入口：唯一同时认识「模块」和「基础设施实现」的地方。
 * 模块之间的同步依赖在这里注入（如 identity 发验证码 → notification 发短信），
 * 异步的副作用走事件，订阅关系见 wiring.ts。
 * 以后把某个模块拆成独立服务，只要在这里把它换成远程调用的同名接口。
 */
export function createContainer(env: Env = loadEnv()) {
  const database = createDatabase(env.DATABASE_URL);
  const { db } = database;
  const redis = createRedis(env.REDIS_URL);
  const store = new RedisTtlStore(redis);
  const rateLimiter = new RedisRateLimiter(redis);
  const bus = new InProcessEventBus<AppEvents>();

  const notification = createNotificationModule({
    sms: createSmsSender(env),
    email: createEmailSender(env),
    siteName: SITE_NAME,
  });

  const identity = createIdentityModule({
    db,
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
  // 别的模块检查权限都经由 identity
  const authz = identity.authorization;

  const storage = createObjectStorage(env);
  const catalog = createCatalogModule({ db, kinds: RESOURCE_KINDS, store, storage, licenses: LICENSES });

  const moderation = createModeration({
    db,
    source: catalog,
    scanners: createContentScanners(env),
    authz,
    // 站点官方账号发布的直接公开
    isExempt: async (authorId) => (await identity.accounts.authorsByIds([authorId])).get(authorId)?.official ?? false,
  });

  const publishing = createPublishing({
    catalog,
    storage,
    reviewPolicy: (submission) => moderation.policy(submission),
    authz,
    rateLimiter,
  });

  const audit = createAudit({ db, authz });

  wireEvents(bus, { catalog, moderation, audit });

  /** 发件箱分发器，由 worker 进程运行；网站进程只写事件不分发 */
  const relay = createOutboxRelay({
    db,
    outboxes: [identityOutbox, catalogOutbox, moderationOutbox],
    bus,
    onError: (error, event) => console.error(`[outbox] ${event.type} ${event.id} 分发失败，稍后重试`, error),
  });

  return {
    env,
    database,
    redis,
    relay,
    notification,
    identity,
    catalog,
    publishing,
    moderation,
    audit,
    async close() {
      await Promise.allSettled([database.close(), redis.quit()]);
    },
  };
}

export type Container = ReturnType<typeof createContainer>;

export { runOutboxRelay } from "./relay";
