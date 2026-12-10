import type { ReactNode } from "react";
import type { LegalDoc } from "./docs";
import styles from "./legal.module.css";

/** 一份站务文件的正文卡片：标题和日期取自登记表，正文由页面给。侧栏目录在 (legal) 布局里 */
export function LegalPage({ doc, children }: { doc: LegalDoc; children: ReactNode }) {
  return (
    <article className={styles.doc}>
      <header className={styles.head}>
        <h1>{doc.label}</h1>
        <p className={styles.meta}>
          更新日期：{doc.updated}
          <span aria-hidden>·</span>
          生效日期：{doc.effective}
        </p>
      </header>
      <div className={styles.body}>{children}</div>
    </article>
  );
}

/** 文首的摘要、重要提示，用浅底色和正文区分开 */
export function LegalNotice({ children }: { children: ReactNode }) {
  return <div className={styles.notice}>{children}</div>;
}
