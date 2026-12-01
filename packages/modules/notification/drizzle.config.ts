import { defineConfig } from "drizzle-kit";

// 只负责生成迁移文件（pnpm db:generate）。执行迁移由 apps/worker 的 setup-db 统一做。
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./migrations",
  schemaFilter: ["notification"],
});
