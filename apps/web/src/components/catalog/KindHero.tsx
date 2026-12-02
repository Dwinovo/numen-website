import type { ResourceKind } from "@numen/catalog";
import styles from "./discover.module.css";

/**
 * 列表页顶部的介绍（照 skills.sh 的首屏）：左边像素字体的大字，右边一段介绍。
 * 文字都来自资源类型的定义，两块依次弹上来。
 */
export function KindHero({ kind }: { kind: ResourceKind }) {
  return (
    <header className={styles.hero}>
      <h1 className={`rise-in ${styles.wordmark}`}>
        <span aria-hidden="true">{kind.wordmark}</span>
        <span className="vh">{kind.label}</span>
      </h1>
      <p className={`rise-in ${styles.intro}`}>{kind.intro}</p>
    </header>
  );
}
