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
  async headers() {
    return [
      {
        source: "/oauth/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  // 站点和管理后台是两个根布局，没有共同的布局放 404，未匹配的地址用 app/global-not-found.tsx
  experimental: { globalNotFound: true },
  // 文档页在构建时生成；llms.txt、llms-full.txt 在运行时读正文（要用 SITE_URL），standalone 包里要带上正文
  outputFileTracingIncludes: {
    "/llms.txt": ["./content/docs/**/*"],
    "/llms-full.txt": ["./content/docs/**/*"],
  },
};

export default config;
