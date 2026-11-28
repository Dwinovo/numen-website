import type { SmsSender } from "@numen/kernel";
import type { Env } from "./config/env";
import { ConsoleSmsSender, TencentSmsSender } from "./sms";

export { type Env, loadEnv } from "./config/env";
export { createDatabase, type Database } from "./db";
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
