import type { ReactNode } from "react";
import { Tabs } from "@/components/site/Tabs";
import styles from "./catalog.module.css";

export interface TabPanel {
  key: string;
  label: string;
  /** 标签上的数字，如文件数 */
  count?: number;
  content: ReactNode;
}

/** 详情页的分栏（说明、文件、版本……），切换用全站的 <Tabs>；只有一栏时不必切换，直接当一节显示 */
export function DetailTabs({ panels }: { panels: readonly TabPanel[] }) {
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
      <Tabs
        label="资源内容"
        className={styles.tabs}
        tabs={panels.map((p) => ({
          key: p.key,
          tab: (
            <>
              {p.label}
              {p.count !== undefined && <span className={styles.tabCount}>{p.count}</span>}
            </>
          ),
          content: p.content,
        }))}
      />
    </div>
  );
}
