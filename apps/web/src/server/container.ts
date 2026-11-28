import "server-only";
import { createIdentityModule } from "@numen/identity";
import { createDatabase, createRedis, createSmsSender, loadEnv, RedisRateLimiter, RedisTtlStore } from "@numen/infra";
import { createNotificationModule } from "@numen/notification";

/**
 * 组装入口：唯一同时认识「模块」和「基础设施实现」的地方。
 * 模块之间的依赖也在这里接线，例如 identity 发验证码 → notification 发短信。
 * 以后把某个模块拆成独立服务，只要在这里把它换成远程调用的同名接口。
 */
function build() {
  const env = loadEnv();
  const database = createDatabase(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);

  const notification = createNotificationModule({ sms: createSmsSender(env) });
  const identity = createIdentityModule({
    store: new RedisTtlStore(redis),
    rateLimiter: new RedisRateLimiter(redis),
    secret: env.VERIFICATION_CODE_SECRET,
    sendCode: (phone, code, ttl) => notification.sendVerificationCode(phone, code, ttl),
  });

  return { env, database, redis, notification, identity };
}

export type Container = ReturnType<typeof build>;

// 开发时热更新会重复执行模块代码，挂在 globalThis 上避免重复建连接池
const g = globalThis as unknown as { __numenContainer?: Container };
export const container = (): Container => (g.__numenContainer ??= build());
