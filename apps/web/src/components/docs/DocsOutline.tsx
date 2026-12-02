"use client";
import { useEffect, useState } from "react";
import type { OutlineItem } from "@/lib/docs/extract";
import styles from "./docs.module.css";

/**
 * 右侧本页大纲（二、三级标题）。读到哪一节就高亮哪一节：取已经滚过页头的最后一个标题。
 */
export function DocsOutline({ items, label }: { items: OutlineItem[]; label: string }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.id);

  useEffect(() => {
    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (headings.length === 0) return;
    const update = () => {
      // 标题滚到页头下面一点（和 scroll-margin-top 一致）就算读到了
      const passed = headings.filter((h) => h.getBoundingClientRect().top <= 96);
      setActive((passed.at(-1) ?? headings[0])?.id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [items]);

  if (items.length === 0) return null;
  return (
    <nav className={styles.outline} aria-label={label}>
      <h2>{label}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.id} data-depth={item.depth}>
            <a
              className={styles.outlineLink}
              href={`#${item.id}`}
              aria-current={item.id === active ? "location" : undefined}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
