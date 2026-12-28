import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/admin/ui/tooltip";
import { MarkSprite } from "@/components/site/Brand";
import { fontVariables } from "../fonts";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "管理后台 · 言出法随", template: "%s · 管理后台" },
  robots: { index: false },
};

/**
 * 管理后台的根布局：自己的 html/body 和样式（Tailwind + shadcn/ui，见 admin.css），不带前台的页头页脚和 site.css。
 * 站点是另一个根布局（app/(site)），两边之间跳转是整页加载
 */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className={fontVariables}>
      <body className="min-h-dvh">
        <MarkSprite />
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
