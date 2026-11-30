import { OUTBOX_CHANNEL, type OutboxRelay } from "@numen/db-kit";
import type { Database } from "@numen/infra";

const POLL_MS = 2000;

/**
 * 持续分发发件箱里的事件：有新事件时数据库会通知（LISTEN / NOTIFY），马上去取；
 * 没收到通知也每 2 秒查一次，兜住通知丢失和到了重试时间的事件。由 worker 进程运行。
 */
export async function runOutboxRelay(container: { database: Database; relay: OutboxRelay }) {
  let stopping = false;
  let kicked = false;
  let wake: (() => void) | null = null;
  const kick = () => {
    kicked = true;
    wake?.();
  };
  const unlisten = await container.database.listen(OUTBOX_CHANNEL, kick);

  const loop = (async () => {
    while (!stopping) {
      kicked = false;
      try {
        await container.relay.drain();
      } catch (error) {
        console.error("[outbox] 分发出错", error);
      }
      if (stopping || kicked) continue;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, POLL_MS);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      wake = null;
    }
  })();

  return {
    async stop() {
      stopping = true;
      wake?.();
      await loop;
      await unlisten();
    },
  };
}
