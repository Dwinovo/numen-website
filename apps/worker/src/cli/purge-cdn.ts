import { createContainer } from "@numen/composition";

/** 部署时执行：新版本上线后刷新 CDN 缓存，免得边缘节点继续返回引用旧脚本的页面 */
const container = createContainer();
try {
  await container.cdn.purgeAll();
  console.info(`[purge-cdn] submitted (${container.env.CDN_PROVIDER})`);
} finally {
  await container.close();
}
