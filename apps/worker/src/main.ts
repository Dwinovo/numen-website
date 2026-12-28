import { createContainer, runOutboxRelay } from "@numen/composition";
import { createBackupUploader } from "./backup-upload";

const HOUR_MS = 3_600_000;

/**
 * 后台任务进程：分发发件箱里的事件（审核流水线、封禁后隐藏内容、操作日志都靠它），
 * 以及每小时的定时任务：把新导出的数据库备份传一份到异地；清掉统计里过期的去重记录。
 */
async function main() {
  const container = createContainer();
  await container.database.ping();
  await container.redis.ping();
  const relay = await runOutboxRelay(container);

  // 备份每天凌晨导出一次，这里每小时看一眼，传失败下个小时再试
  const backups = container.backupStorage;
  const uploader = backups ? createBackupUploader({ dir: container.env.BACKUP_DIR, storage: backups }) : null;
  const hourly = () => {
    void uploader?.run().catch((error: unknown) => console.error("[backup-upload] failed", error));
    void container.analytics.prune().catch((error: unknown) => console.error("[analytics-prune] failed", error));
  };
  hourly();
  const hourlyTimer = setInterval(hourly, HOUR_MS);
  console.info("[worker] ready");

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`[worker] ${signal}, shutting down`);
    clearInterval(hourlyTimer);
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
