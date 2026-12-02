import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_SC } from "next/font/google";
import type { ReactNode } from "react";
import { AuthDialogHost } from "@/components/auth/AuthDialogHost";
import { MarkSprite } from "@/components/site/Brand";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { MotionPreferences } from "@/components/site/MotionPreferences";
import "./globals.css";
import "@/styles/site.css";
import "@/styles/ngui.css";

// 字体在构建时下载、随站点一起发布，浏览器不会去请求 Google
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-jetbrains" });
// 中文字体按 unicode-range 切成很多片，浏览器只下载页面上用到的字，所以不预加载。
// 只取这四档字重（和设计稿一致），600/800 会就近落到 700/900，标题的粗细才和设计稿对得上
const notoSc = Noto_Sans_SC({
  weight: ["400", "500", "700", "900"],
  variable: "--font-noto-sc",
  preload: false,
  adjustFontFallback: false,
  fallback: ["PingFang SC", "Microsoft YaHei"],
});

export const metadata: Metadata = {
  title: "言出法随 Numen",
  description: "你的 Minecraft 个人智能体。浏览、安装、分享技能和人设。",
};

// 样式里用了 env(safe-area-inset-*)，需要 viewport-fit=cover 才会生效
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className={`${inter.variable} ${mono.variable} ${notoSc.variable}`}>
      <body className="min-h-dvh">
        <MotionPreferences>
          <MarkSprite />
          <Header />
          {children}
          <Footer />
          <AuthDialogHost />
        </MotionPreferences>
      </body>
    </html>
  );
}
