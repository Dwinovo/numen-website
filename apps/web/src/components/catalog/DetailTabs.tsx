"use client";
import { type ReactNode, useId, useState } from "react";
import styles from "./catalog.module.css";

export interface TabPanel {
  key: string;
  label: string;
  /** 标签上的数字，如文件数 */
  count?: number;
  content: ReactNode;
}

/**
 * 详情页的分栏。各栏内容都在服务端渲染好、一起发到浏览器，这里只负责切换显示；
 * 没开 JS 时停在第一栏。页面要被 CDN 缓存，所以不用地址参数记当前栏。
 */
export function DetailTabs({ panels }: { panels: readonly TabPanel[] }) {
  const [current, setCurrent] = useState(panels[0]?.key);
  const id = useId();
  if (panels.length === 0) return null;
  // 只有一栏（比如外链资源只有版本记录）就不必切换，直接当一节显示
  if (panels.length === 1 && panels[0]) {
    return (
      <section>
        <h2 className={styles.sectionTitle}>{panels[0].label}</h2>
        {panels[0].content}
      </section>
    );
  }

  return (
    <div>
      <div className={`tabs ${styles.tabs}`} role="tablist" aria-label="资源内容">
        {panels.map((p) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            id={`${id}-tab-${p.key}`}
            aria-selected={p.key === current}
            aria-controls={`${id}-panel-${p.key}`}
            onClick={() => setCurrent(p.key)}
          >
            {p.label}
            {p.count !== undefined && <span className={styles.tabCount}>{p.count}</span>}
          </button>
        ))}
      </div>
      {panels.map((p) => (
        <div
          key={p.key}
          role="tabpanel"
          id={`${id}-panel-${p.key}`}
          aria-labelledby={`${id}-tab-${p.key}`}
          hidden={p.key !== current}
        >
          {p.content}
        </div>
      ))}
    </div>
  );
}
