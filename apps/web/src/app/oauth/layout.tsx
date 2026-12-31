import { Gamepad2, LockKeyhole } from "lucide-react";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { DocLink } from "@/components/legal/DocLink";
import { PRIVACY, TERMS } from "@/components/legal/docs";
import { MarkSquare } from "@/components/site/Brand";
import { SiteDocument } from "@/components/site/SiteDocument";
import styles from "./oauth.module.css";

export const metadata: Metadata = {
  title: "Minecraft 游戏授权 · 言出法随",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { viewportFit: "cover" };

/** 连接两端的图标和背景只渲染一次，登录、注册和授权共用。 */
function GameBanner() {
  return (
    <div className={styles.banner} aria-hidden="true">
      <svg
        aria-hidden="true"
        className={styles.landscape}
        viewBox="0 0 120 28"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
      >
        <path fill="var(--cloud)" d="M5 7h3V5h6v1h3v1h4v2H5zM23 12h6v1h-6zM93 6h6V4h5v1h3v1h4v2H93zM85 11h7v1h-7z" />
        <path
          fill="var(--hills)"
          d="M0 13h8v2h7v3h5v-2h7v3h6v2h6v2h7v2h23v-2h8v-3h8v-2h4v-3h7v2h6v-3h6v-2h8v-2h4v18H0z"
        />
        <path fill="var(--grass)" d="M0 19h6v2h9v2h9v1h9v2h8v1h34v-1h9v-2h6v-1h8v-2h10v-2h8v-1h4v10H0z" />
        <path
          fill="var(--trees)"
          d="M9 21v-4H6v-5h1v-1h6v1h1v5h-3v4zM20 23v-2h-2v-4h5v4h-2v2zM102 21v-3h-2v-4h5v4h-2v3zM111 19v-4h-3v-5h1V9h6v1h1v5h-3v4z"
        />
      </svg>
      <MarkSquare className={styles.tile} />
      <span className={styles.connection}>
        <LockKeyhole size={16} />
      </span>
      <span className={`${styles.tile} ${styles.game}`}>
        <Gamepad2 size={36} />
      </span>
    </div>
  );
}

export default function OAuthLayout({ children }: { children: ReactNode }) {
  return (
    <SiteDocument standalone>
      <main className={styles.shell}>
        <div className={styles.frame}>
          <div className={styles.card}>
            <GameBanner />
            {children}
          </div>
          <footer className={styles.footer}>
            <span>言出法随 Numen</span>
            <DocLink doc={TERMS} newTab />
            <DocLink doc={PRIVACY} newTab />
          </footer>
        </div>
      </main>
    </SiteDocument>
  );
}
