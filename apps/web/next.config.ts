import type { NextConfig } from "next";
import pkg from "./package.json" with { type: "json" };

const config: NextConfig = {
  output: "standalone",
  // 内部包直接以 TypeScript 源码引用，由 Next 编译
  transpilePackages: Object.keys(pkg.dependencies).filter((name) => name.startsWith("@numen/")),
  serverExternalPackages: [
    "pg",
    "ioredis",
    "tencentcloud-sdk-nodejs-sms",
    "tencentcloud-sdk-nodejs-ses",
    "cos-nodejs-sdk-v5",
    "@alicloud/captcha20230305",
  ],
  poweredByHeader: false,
};

export default config;
