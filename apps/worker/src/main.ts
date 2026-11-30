import { createContainer, runOutboxRelay } from "@numen/composition";

/**
 * 后台任务进程：分发发件箱里的事件（审核流水线、封禁后隐藏内容、操作日志都靠它）。
 * 以后的定时任务（统计汇总）也挂在这里。
 */
async function main() {
  const container = createContainer();
  await container.database.ping();
  await container.redis.ping();
  const relay = await runOutboxRelay(container);
  console.info("[worker] ready");

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`[worker] ${signal}, shutting down`);
    await relay.stop();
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
