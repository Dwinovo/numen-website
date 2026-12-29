import { join } from "node:path";
import type {
  CdnPurger,
  CiVerifier,
  ContentScanner,
  DirectUpload,
  EmailSender,
  HumanVerifier,
  ObjectStorage,
  SmsSender,
} from "@numen/kernel";
import { EdgeOneCdnPurger, NoopCdnPurger } from "./cdn";
import { edgeOneTypeASigner } from "./cdn/url-sign";
import { GithubActionsVerifier, NoCiVerifier } from "./ci/github-actions";
import type { Env } from "./config/env";
import { ConsoleEmailSender, TencentEmailSender } from "./email";
import { AliyunHumanVerifier, NoHumanVerifier, TencentHumanVerifier } from "./human-check";
import { KeywordScanner } from "./moderation/keywords";
import { ConsoleSmsSender, TencentSmsSender } from "./sms";
import { LocalObjectStorage, NoDirectUpload } from "./storage";
import { CosObjectStorage } from "./storage/cos";

export { EdgeOneCdnPurger, NoopCdnPurger } from "./cdn";
export { GithubActionsVerifier, NoCiVerifier } from "./ci/github-actions";
export { type Env, loadEnv } from "./config/env";
export { createDatabase, type Database, type ModuleMigrations, runMigrations } from "./db";
export { ConsoleEmailSender, TencentEmailSender } from "./email";
export { AliyunHumanVerifier, NoHumanVerifier, TencentHumanVerifier } from "./human-check";
export { KeywordScanner } from "./moderation/keywords";
export { createRedis, RedisRateLimiter, RedisTtlStore } from "./redis";
export { ConsoleSmsSender, TencentSmsSender } from "./sms";
export { LocalObjectStorage, NoDirectUpload } from "./storage";
export { CosObjectStorage } from "./storage/cos";

// 下面按配置选实现。必填项在 loadEnv 里已经按服务商校验过，这里可以放心取。

export function createSmsSender(env: Env): SmsSender {
  if (env.SMS_PROVIDER === "console") return new ConsoleSmsSender();
  return new TencentSmsSender({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    region: env.TENCENT_SMS_REGION,
    sdkAppId: env.TENCENT_SMS_APP_ID!,
    signName: env.TENCENT_SMS_SIGN_NAME!,
    templates: {
      sign_in_code: env.TENCENT_SMS_TEMPLATE_SIGN_IN_CODE!,
      reset_password_code: env.TENCENT_SMS_TEMPLATE_RESET_PASSWORD_CODE!,
      change_phone_code: env.TENCENT_SMS_TEMPLATE_CHANGE_PHONE_CODE!,
    },
  });
}

export function createEmailSender(env: Env): EmailSender {
  if (env.EMAIL_PROVIDER === "console") return new ConsoleEmailSender();
  return new TencentEmailSender({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    region: env.TENCENT_SES_REGION,
    from: env.EMAIL_FROM!,
    templates: {
      verification_code: env.TENCENT_SES_TEMPLATE_VERIFICATION_CODE!,
      email_verification: env.TENCENT_SES_TEMPLATE_EMAIL_VERIFICATION!,
    },
  });
}

export function createObjectStorage(env: Env): ObjectStorage {
  if (env.STORAGE_PROVIDER === "local") return new LocalObjectStorage(env.STORAGE_LOCAL_DIR!);
  return new CosObjectStorage({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    bucket: env.COS_BUCKET!,
    region: env.COS_REGION,
    publicBaseUrl: env.STORAGE_PUBLIC_BASE_URL,
    signUrl: env.STORAGE_URL_SIGN_KEY ? edgeOneTypeASigner(env.STORAGE_URL_SIGN_KEY) : undefined,
  });
}

/**
 * 站方自己发布的静态文件（模组 jar）：公开下载、不签名。直传地址只有 COS 能签，本机目录不支持直传
 */
export function createStaticStorage(env: Env): { storage: ObjectStorage; uploads: DirectUpload } {
  if (env.STATIC_STORAGE_PROVIDER === "local") {
    return { storage: new LocalObjectStorage(join(env.STORAGE_LOCAL_DIR!, "static")), uploads: new NoDirectUpload() };
  }
  const cos = new CosObjectStorage({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    bucket: env.STATIC_COS_BUCKET!,
    region: env.COS_REGION,
    publicBaseUrl: env.STATIC_PUBLIC_BASE_URL,
    accelerateUploads: env.STATIC_UPLOAD_ACCELERATE,
  });
  return { storage: cos, uploads: cos };
}

/** 模组发版入口认谁 */
export function createReleasePublisherVerifier(env: Env): CiVerifier {
  if (env.RELEASE_PUBLISHER === "none") return new NoCiVerifier();
  return new GithubActionsVerifier({
    audience: new URL(env.SITE_URL).origin,
    repositoryId: env.RELEASE_GITHUB_REPOSITORY_ID!,
    workflows: [env.RELEASE_GITHUB_WORKFLOW!, env.RELEASE_GITHUB_BUILD_WORKFLOW].filter((w): w is string => !!w),
  });
}

/** 审核流水线的自动检查，按顺序执行。以后接腾讯云内容安全、AI 审核，在这里按配置加上 */
export function createContentScanners(env: Env): ContentScanner[] {
  return env.MODERATION_KEYWORDS_FILE ? [KeywordScanner.fromFile(env.MODERATION_KEYWORDS_FILE)] : [];
}

export function createCdnPurger(env: Env): CdnPurger {
  if (env.CDN_PROVIDER === "none") return new NoopCdnPurger();
  return new EdgeOneCdnPurger({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    zoneId: env.EDGEONE_ZONE_ID!,
    hosts: env
      .CDN_PURGE_HOSTS!.split(",")
      .map((h) => h.trim())
      .filter(Boolean),
  });
}

export function createHumanVerifier(env: Env): HumanVerifier {
  if (env.HUMAN_CHECK_PROVIDER === "none") return new NoHumanVerifier();
  if (env.HUMAN_CHECK_PROVIDER === "aliyun") {
    return new AliyunHumanVerifier({
      accessKeyId: env.ALIYUN_ACCESS_KEY_ID!,
      accessKeySecret: env.ALIYUN_ACCESS_KEY_SECRET!,
      sceneId: env.ALIYUN_CAPTCHA_SCENE_ID!,
      prefix: env.ALIYUN_CAPTCHA_PREFIX!,
    });
  }
  return new TencentHumanVerifier({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    appId: env.TENCENT_CAPTCHA_APP_ID!,
    appSecretKey: env.TENCENT_CAPTCHA_APP_SECRET_KEY!,
  });
}

/** 放数据库备份异地副本的地方；不传异地（本地开发）返回 null */
export function createBackupStorage(env: Env): ObjectStorage | null {
  if (env.BACKUP_UPLOAD_PROVIDER === "none") return null;
  return new CosObjectStorage({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    bucket: env.COS_BACKUP_BUCKET!,
    region: env.COS_REGION,
  });
}
