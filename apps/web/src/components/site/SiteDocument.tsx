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

/** 站点和全局 404 共用前台外壳。独立的游戏授权页只用主题和品牌，不挂导航及全站登录弹窗。 */
export function SiteDocument({ children, standalone = false }: { children: ReactNode; standalone?: boolean }) {
  return (
    <html lang="zh-CN" className={fontVariables}>
      <body className="min-h-dvh">
        <MotionPreferences>
          <MarkSprite />
          {!standalone && <Header />}
          {children}
          {!standalone && <Footer />}
          {!standalone && <AuthDialogHost />}
        </MotionPreferences>
        <PageviewBeacon />
      </body>
    </html>
  );
}
