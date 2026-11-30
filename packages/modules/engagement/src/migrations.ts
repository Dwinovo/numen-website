import { fileURLToPath } from "node:url";

/** 迁移文件位置。只给部署时的迁移脚本用，不从 index.ts 导出，免得被打包进网页。 */
export const engagementMigrations = {
  module: "engagement",
  folder: fileURLToPath(new URL("../migrations", import.meta.url)),
};
