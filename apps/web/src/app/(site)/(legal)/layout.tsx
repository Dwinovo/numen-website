import type { ReactNode } from "react";
import { LegalNav } from "@/components/legal/LegalNav";
import styles from "@/components/legal/legal.module.css";

/** 用户协议、社区规范、隐私政策共用的版式：左边目录，右边正文（地址不变，仍是 /terms 等） */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <main className="gutter">
      <div className={`wrap ${styles.shell}`}>
        <aside className={styles.side}>
          <LegalNav />
        </aside>
        {children}
      </div>
    </main>
  );
}
