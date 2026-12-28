import type { ReactNode } from "react";
import { fontVariables } from "@/app/fonts";
import { AuthDialogHost } from "@/components/auth/AuthDialogHost";
import { MarkSprite } from "@/components/site/Brand";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { MotionPreferences } from "@/components/site/MotionPreferences";
import { PageviewBeacon } from "@/components/site/PageviewBeacon";
import "@/app/globals.css";
import "@/styles/site.css";

/**
 * 前台的整页外壳：页头、页脚、登录弹窗、访问统计。站点根布局和全局 404 都用它，
 * 管理后台是另一个根布局（app/(admin)），两边的样式互不影响，在两者之间跳转是整页加载
 */
export function SiteDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className={fontVariables}>
      <body className="min-h-dvh">
        <MotionPreferences>
          <MarkSprite />
          <Header />
          {children}
          <Footer />
          <AuthDialogHost />
        </MotionPreferences>
        <PageviewBeacon />
      </body>
    </html>
  );
}
