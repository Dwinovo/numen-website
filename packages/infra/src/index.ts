import type { EmailSender, SmsSender } from "@numen/kernel";
import type { Env } from "./config/env";
import { ConsoleEmailSender } from "./email";
import { ConsoleSmsSender, TencentSmsSender } from "./sms";

export { type Env, loadEnv } from "./config/env";
export { createDatabase, type Database, type ModuleMigrations, runMigrations } from "./db";
export { ConsoleEmailSender } from "./email";
export { createRedis, RedisRateLimiter, RedisTtlStore } from "./redis";
export { ConsoleSmsSender, TencentSmsSender } from "./sms";

/** 按配置选短信实现：签名审核下来前用 console，之后把 SMS_PROVIDER 改成 tencent 即可。 */
export function createSmsSender(env: Env): SmsSender {
  if (env.SMS_PROVIDER === "console") return new ConsoleSmsSender();
  return new TencentSmsSender({
    secretId: env.TENCENT_SECRET_ID!,
    secretKey: env.TENCENT_SECRET_KEY!,
    region: env.TENCENT_SMS_REGION,
    sdkAppId: env.TENCENT_SMS_APP_ID!,
    signName: env.TENCENT_SMS_SIGN_NAME!,
    templates: { verification_code: env.TENCENT_SMS_TEMPLATE_VERIFICATION_CODE! },
  });
}

/** 邮件实现。腾讯云邮件推送配好前只有 console（内容打印在日志里）。 */
export function createEmailSender(_env: Env): EmailSender {
  return new ConsoleEmailSender();
}
