import { createAnalytics } from "@numen/analytics";
import { createAudit } from "@numen/audit";
import { catalogOutbox, createCatalogModule } from "@numen/catalog";
import { createOutboxRelay } from "@numen/db-kit";
import { createEngagement, engagementOutbox } from "@numen/engagement";
import { createIdentityModule, identityOutbox, type VerificationPurpose } from "@numen/identity";
import {
  createBackupStorage,
  createCdnPurger,
  createContentScanners,
  createDatabase,
  createEmailSender,
  createHumanVerifier,
  createObjectStorage,
  createRedis,
  createReleasePublisherVerifier,
  createSmsSender,
  createStaticStorage,
  type Env,
  loadEnv,
  RedisRateLimiter,
  RedisTtlStore,
} from "@numen/infra";
import { type ClientHeaderNames, createContentDirectory, InProcessEventBus, type SmsTemplate } from "@numen/kernel";
import { createModeration, moderationOutbox } from "@numen/moderation";
import { createNotificationModule } from "@numen/notification";
import { createPublishing } from "@numen/publishing";
import { createReleases, releasesOutbox } from "@numen/releases";
import {
  COMMENTABLE,
  CONTENT_TYPES,
  LICENSES,
  LIKE_REACTION,
  REACTIONS,
  REPORT_REASONS,
  RESOURCE_KINDS,
} from "./content";
import type { AppEvents } from "./events";
import { METRICS } from "./metrics";
import { DEFAULT_ROLE_KEY } from "./roles";
import { wireEvents } from "./wiring";

export const SITE_NAME = "言出法随";

/** 每种用途的验证码用哪条短信文案。新加用途时这里不补会编译失败，不会发错文案 */
const SMS_CODE_TEMPLATE: Record<VerificationPurpose, SmsTemplate> = {
  register: "sign_in_code",
  login: "sign_in_code",
  reset_password: "reset_password_code",
  change_phone: "change_phone_code",
};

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
  // 访客的 IP、端口从哪些请求头读：登录日志（identity）和网站接口共用这一份
  const clientHeaders: ClientHeaderNames = { ip: env.CLIENT_IP_HEADER, port: env.CLIENT_PORT_HEADER };

  const notification = createNotificationModule({
    db,
    sms: createSmsSender(env),
    email: createEmailSender(env),
    siteName: SITE_NAME,
  });

  // 自动检查（敏感词等）：审核新版本、发表评论、注册用户名共用
  const scanners = createContentScanners(env);

  const identity = createIdentityModule({
    db,
    store,
    rateLimiter,
    scanners,
    verificationSecret: env.VERIFICATION_CODE_SECRET,
    // 验证码发到每种联系方式：手机号按用途选短信模板，邮箱用通用的验证码邮件
    sendCode: {
      phone: (d) => notification.sendSmsCode(d.target, SMS_CODE_TEMPLATE[d.purpose], d.code, d.ttlMinutes),
      email: (d) => notification.sendEmailCode(d.target, d.code, d.ttlMinutes),
    },
    human: createHumanVerifier(env),
    auth: {
      secret: env.AUTH_SECRET,
      siteUrl: env.SITE_URL,
      clientHeaders,
      secureCookies: env.SITE_URL.startsWith("https://"),
    },
    sendEmailVerificationLink: (email, link) => notification.sendEmailVerificationLink(email, link),
    defaultRoleKey: DEFAULT_ROLE_KEY,
  });
  // 别的模块检查权限都经由 identity
  const authz = identity.authorization;

  // 统计：各模块声明的指标；事件来的在 wiring 里订阅，浏览、下载由模块经 analytics.counter 计数
  const analytics = createAnalytics({ db, authz, metrics: METRICS });

  const storage = createObjectStorage(env);
  const catalog = createCatalogModule({
    db,
    kinds: RESOURCE_KINDS,
    store,
    storage,
    licenses: LICENSES,
    likeReaction: LIKE_REACTION,
    usage: analytics.counter,
  });

  // 站上的各种内容登记在这里，下架、举报、评论、封禁后隐藏都经由它，不直接认识拥有内容的模块
  const contents = createContentDirectory();
  contents.register(CONTENT_TYPES.resource, catalog.content);

  const engagement = createEngagement({
    db,
    authz,
    contents,
    commentable: COMMENTABLE,
    reactionKinds: REACTIONS,
    scanners,
    rateLimiter,
  });
  contents.register(CONTENT_TYPES.comment, engagement.comments.content);

  const moderation = createModeration({
    db,
    authz,
    contents,
    source: catalog,
    scanners,
    reasons: REPORT_REASONS,
    rateLimiter,
    // 站点官方账号发布的直接公开
    isExempt: async (authorId) => (await identity.accounts.authorsByIds([authorId])).get(authorId)?.official ?? false,
  });

  const publishing = createPublishing({
    catalog,
    storage,
    reviewPolicy: (submission) => moderation.review.policy(submission),
    authz,
    rateLimiter,
  });

  const audit = createAudit({ db, authz });

  // 模组发版：jar 放静态资源桶，公开下载；发版工作流凭 GitHub OIDC 令牌直传、登记（ADR releases 0001）
  const staticFiles = createStaticStorage(env);
  const cdn = createCdnPurger(env);
  const releases = createReleases({
    db,
    storage: staticFiles.storage,
    uploads: staticFiles.uploads,
    artifact: "numen",
    usage: analytics.counter,
    cdn,
  });

  wireEvents(bus, { catalog, moderation, engagement, identity, inbox: notification.inbox, audit, analytics, contents });

  /** 发件箱分发器，由 worker 进程运行；网站进程只写事件不分发 */
  const relay = createOutboxRelay({
    db,
    outboxes: [identityOutbox, catalogOutbox, moderationOutbox, engagementOutbox, releasesOutbox],
    bus,
    onError: (error, event) => console.error(`[outbox] ${event.type} ${event.id} 分发失败，稍后重试`, error),
  });

  return {
    env,
    rateLimiter,
    clientHeaders,
    /** 数据库备份的异地副本放哪里（worker 定时上传）；null 表示不传 */
    backupStorage: createBackupStorage(env),
    /** 发布后刷新 CDN 缓存（部署脚本经 worker 的 purge-cdn 命令调用）；模组版本下架时 releases 自己按网址刷新 */
    cdn,
    /** 模组发版入口认的调用方（发版工作流） */
    releasePublisher: createReleasePublisherVerifier(env),
    database,
    redis,
    relay,
    notification,
    identity,
    catalog,
    publishing,
    moderation,
    engagement,
    contents,
    audit,
    analytics,
    releases,
    async close() {
      await Promise.allSettled([database.close(), redis.quit()]);
    },
  };
}

export type Container = ReturnType<typeof createContainer>;

export { runOutboxRelay } from "./relay";
