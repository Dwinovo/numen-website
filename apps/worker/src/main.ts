import { createDatabase, createRedis, loadEnv } from "@numen/infra";

/**
 * 后台任务进程的组装入口。现在只检查依赖并保持运行；
 * M3 起在这里挂上 BullMQ 队列消费者（审核流水线、邮件、统计汇总）和发件箱分发。
 */
async function main() {
  const env = loadEnv();
  const database = createDatabase(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);

  await database.ping();
  await redis.ping();
  console.info("[worker] ready");

  const shutdown = async (signal: string) => {
    console.info(`[worker] ${signal}, shutting down`);
    await Promise.allSettled([database.close(), redis.quit()]);
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("[worker] failed to start", error);
  process.exit(1);
});
