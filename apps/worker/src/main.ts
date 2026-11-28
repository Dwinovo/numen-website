import { createContainer } from "@numen/composition";

/**
 * 后台任务进程。现在只检查依赖并保持运行；
 * M3 起在这里挂上 BullMQ 队列消费者（审核流水线、邮件、统计汇总）和发件箱分发。
 */
async function main() {
  const container = createContainer();
  await container.database.ping();
  await container.redis.ping();
  console.info("[worker] ready");

  const shutdown = async (signal: string) => {
    console.info(`[worker] ${signal}, shutting down`);
    await container.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("[worker] failed to start", error);
  process.exit(1);
});
