"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Avatar } from "@/components/site/Avatar";
import { profileHref } from "@/components/site/links";
import { useViewer } from "@/lib/viewer";
import styles from "./account.module.css";
import { ACCOUNT_GROUPS, formatBadge } from "./sections";

/** 当前页的底色从一项滑到另一项，和站上分栏切换（site/Tabs）同一组参数 */
const SLIDE = { type: "spring", visualDuration: 0.3, bounce: 0 } as const;

/**
 * 个人中心的左边栏：上面是自己的头像和名字（去公开主页），下面按 ACCOUNT_GROUPS 分组列出各页。
 * 外框在 layout 里，换页时这一栏不重渲染，所以当前页按路径在浏览器里算；窄屏收成一排横着滚的标签。
 */
export function AccountNav() {
  const pathname = usePathname();
  const viewer = useViewer();
  const nav = useRef<HTMLElement>(null);
  // 窄屏那一排标签横着滚：换页后把当前页横着滚到中间（只动这一排，不动页面；宽屏时这一排不滚动，不会动）
  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在换页后滚一次
  useEffect(() => {
    const row = nav.current;
    const link = row?.querySelector("[aria-current]");
    if (!row || !link) return;
    const r = row.getBoundingClientRect();
    const l = link.getBoundingClientRect();
    row.scrollLeft += l.left - r.left - (r.width - l.width) / 2;
  }, [pathname]);
  return (
    <aside className={styles.side}>
      {viewer ? (
        <Link className={styles.me} href={profileHref(viewer.username)}>
          <Avatar username={viewer.username} size={48} />
          <span>
            <strong>{viewer.displayName}</strong>
            <small>查看我的主页 →</small>
          </span>
        </Link>
      ) : (
        <span className={`${styles.me} ${styles.placeholder}`} aria-hidden="true" />
      )}
      <nav ref={nav} className={styles.nav} aria-label="个人中心">
        {ACCOUNT_GROUPS.map((group) => (
          <div key={group.label} className={styles.group}>
            <p className={styles.groupLabel}>{group.label}</p>
            {group.pages.map(({ href, label, icon: Icon, count }) => {
              const current = pathname === href;
              const n = viewer && count ? count(viewer) : 0;
              return (
                <Link key={href} href={href} className={styles.link} aria-current={current ? "page" : undefined}>
                  {current && <motion.span layoutId="account-nav" className={styles.linkBg} transition={SLIDE} />}
                  <Icon size={18} aria-hidden="true" />
                  {label}
                  {n > 0 && <span className={styles.count}>{formatBadge(n)}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
