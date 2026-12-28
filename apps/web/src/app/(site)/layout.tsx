import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteDocument } from "@/components/site/SiteDocument";

export const metadata: Metadata = {
  title: "言出法随 Numen",
  description: "你的 Minecraft 个人智能体。浏览、安装、分享技能和人设。",
};

// 样式里用了 env(safe-area-inset-*)，需要 viewport-fit=cover 才会生效
export const viewport: Viewport = { viewportFit: "cover" };

/** 站点的根布局 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteDocument>{children}</SiteDocument>;
}
