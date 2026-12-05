import type { ReactNode } from "react";
import styles from "./legal.module.css";

/** 用户协议、隐私政策、社区规范共用的版式：标题、生效日期、正文 */
export function LegalPage({ title, effective, children }: { title: string; effective: string; children: ReactNode }) {
  return (
    <main className="gutter">
      <article className={`wrap ${styles.page}`}>
        <header>
          <h1>{title}</h1>
          <p className={styles.meta}>生效日期：{effective}</p>
        </header>
        <div className={styles.body}>{children}</div>
      </article>
    </main>
  );
}
