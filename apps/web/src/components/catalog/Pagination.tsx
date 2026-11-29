import Link from "next/link";
import styles from "./catalog.module.css";

type Props = {
  page: number;
  pages: number;
  href: (page: number) => string;
  className?: string;
};

/** 页码：第一页、最后一页和当前页前后各一页，中间省略。只有一页时不显示 */
export function Pagination({ page, pages, href, className }: Props) {
  if (pages <= 1) return null;
  const current = Math.min(page, pages);
  return (
    <nav className={className ? `${styles.pager} ${className}` : styles.pager} aria-label="翻页">
      {current > 1 && (
        <Link href={href(current - 1)} rel="prev" aria-label="上一页">
          ‹
        </Link>
      )}
      {pageItems(current, pages).map((item, i) =>
        item === "gap" ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: 省略号没有自己的标识，位置就是它的身份
          <span key={`gap-${i}`} className={styles.pagerGap} aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-current={item === current ? "page" : undefined}
            aria-label={`第 ${item} 页`}
          >
            {item}
          </Link>
        ),
      )}
      {current < pages && (
        <Link href={href(current + 1)} rel="next" aria-label="下一页">
          ›
        </Link>
      )}
    </nav>
  );
}

function pageItems(current: number, pages: number): (number | "gap")[] {
  const shown = [...new Set([1, current - 1, current, current + 1, pages])]
    .filter((p) => p >= 1 && p <= pages)
    .sort((a, b) => a - b);
  const items: (number | "gap")[] = [];
  let prev = 0;
  for (const p of shown) {
    // 只隔一页时直接显示那一页，比显示省略号还短
    if (p - prev === 2) items.push(prev + 1);
    else if (p - prev > 2) items.push("gap");
    items.push(p);
    prev = p;
  }
  return items;
}
