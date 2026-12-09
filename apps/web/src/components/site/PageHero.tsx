import type { ReactNode } from "react";
import styles from "./PageHero.module.css";

/**
 * 页面顶部的介绍（照 skills.sh 的首屏）：左边像素字体的大字，右边一段介绍，两块依次弹上来。
 * 资源列表页、下载页共用；大字只是装饰，读屏软件读的是 label。
 */
export function PageHero({ wordmark, label, intro }: { wordmark: string; label: string; intro: ReactNode }) {
  return (
    <header className={styles.hero}>
      <h1 className={`rise-in ${styles.wordmark}`}>
        <span aria-hidden="true">{wordmark}</span>
        <span className="vh">{label}</span>
      </h1>
      <p className={`rise-in ${styles.intro}`}>{intro}</p>
    </header>
  );
}
