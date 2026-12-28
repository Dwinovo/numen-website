import { Inter, JetBrains_Mono, Noto_Sans_SC } from "next/font/google";

// 字体在构建时下载、随站点一起发布，浏览器不会去请求 Google。站点、管理后台、404 三个根布局共用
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

/** 放在 <html> 上：三套字体的 CSS 变量 */
export const fontVariables = `${inter.variable} ${mono.variable} ${notoSc.variable}`;
