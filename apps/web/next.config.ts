import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  // 内部包直接以 TypeScript 源码引用，由 Next 编译
  transpilePackages: ["@numen/kernel", "@numen/infra", "@numen/identity", "@numen/notification"],
  serverExternalPackages: ["pg", "ioredis", "tencentcloud-sdk-nodejs-sms"],
  poweredByHeader: false,
};

export default config;
