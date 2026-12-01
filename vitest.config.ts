import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/**/src/**/*.test.ts", "apps/**/src/**/*.test.ts"],
    environment: "node",
    // 模块测试在进程内起 PGlite 跑全部迁移，机器忙时单个测试会超过默认的 5 秒
    testTimeout: 30_000,
  },
});
