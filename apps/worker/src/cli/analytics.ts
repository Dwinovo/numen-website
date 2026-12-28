import { createContainer } from "@numen/composition";

/**
 * 统计的运维命令：
 *
 *   analytics rebuild
 *       从操作日志里的全部历史事件重建事件来的指标（注册、发布、审核……）。加了新指标、改了算法以后跑一次；
 *       浏览、下载这类用量计数不受影响。可以重复执行
 */
const [command] = process.argv.slice(2);
if (command !== "rebuild") {
  console.error("用法：analytics rebuild（见 apps/worker/src/cli/analytics.ts 开头）");
  process.exit(2);
}
const container = createContainer();
try {
  const { events } = await container.analytics.rebuild(container.audit.history());
  console.info(`已重建，重放了 ${events} 条事件`);
} finally {
  await container.close();
}
