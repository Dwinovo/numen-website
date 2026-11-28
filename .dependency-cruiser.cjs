/**
 * 模块边界检查（pnpm boundaries）。违反就让 CI 失败，不靠自觉。
 *
 * 规则：
 * 1. 模块之间只能经由对方的 src/index.ts 调用，不能引用内部文件
 * 2. 模块不能依赖基础设施实现（@numen/infra）和框架（next、react），只能依赖 @numen/kernel 的端口
 * 3. kernel 不依赖任何内部包
 * 4. infra 不依赖任何业务模块
 * 5. 不允许循环依赖
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "module-private-internals",
      comment: "模块之间只能引用对方的公开入口 src/index.ts",
      severity: "error",
      from: { path: "^packages/modules/([^/]+)/" },
      to: {
        path: "^packages/modules/([^/]+)/src/(?!index\\.ts$)",
        pathNot: "^packages/modules/$1/",
      },
    },
    {
      name: "module-no-infra-or-framework",
      comment: "模块只依赖 kernel 的端口，具体实现由组装入口注入",
      severity: "error",
      from: { path: "^packages/modules/" },
      to: {
        path: [
          "^packages/infra/",
          "^apps/",
          "node_modules/(next|react|react-dom|ioredis|pg|drizzle-orm/node-postgres)/",
        ],
      },
    },
    {
      name: "kernel-is-leaf",
      comment: "kernel 是最底层，不依赖任何内部包",
      severity: "error",
      from: { path: "^packages/kernel/" },
      to: { path: "^(packages/(infra|modules)|apps)/" },
    },
    {
      name: "infra-no-modules",
      comment: "基础设施只实现 kernel 的端口，不认识业务模块",
      severity: "error",
      from: { path: "^packages/infra/" },
      to: { path: "^(packages/modules|apps)/" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: {
      path: ["\\.next/", "node_modules/\\.pnpm/.*/node_modules/(?!(next|react|react-dom|ioredis|pg|drizzle-orm))"],
    },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    preserveSymlinks: false,
    tsConfig: { fileName: "apps/web/tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      mainFields: ["module", "main", "types"],
    },
  },
};
