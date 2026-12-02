"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { DocLocale } from "@/lib/docs/config";
import { localizedPath } from "@/lib/docs/pages";
import styles from "./docs.module.css";

export interface NavGroup {
  label: string;
  items: { href: string; title: string }[];
}

interface Props {
  groups: NavGroup[];
  /** 窄屏时收起目录的按钮上的字 */
  label: string;
  current: DocLocale;
  locales: { locale: DocLocale; label: string }[];
}

/**
 * 左侧目录和语言切换。当前页高亮（看地址），语言切换到另一种语言的同一页。
 * 窄屏时目录收成一个按钮，点开展开；换了页面自动收起。
 */
export function DocsNav({ groups, label, current, locales }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  // 换了页面就收起（在渲染时比较，不用 effect）
  if (open && openedAt !== pathname) setOpen(false);

  return (
    <nav className={styles.nav} aria-label={label}>
      <button
        type="button"
        className={styles.navToggle}
        aria-expanded={open}
        onClick={() => {
          setOpenedAt(pathname);
          setOpen((o) => !o);
        }}
      >
        {label}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className={styles.navBody} data-open={open || undefined}>
        {groups.map((g) => (
          <section key={g.label} className={styles.navGroup}>
            <h2>{g.label}</h2>
            <ul>
              {g.items.map((item) => (
                <li key={item.href}>
                  <Link
                    className={styles.navLink}
                    href={item.href}
                    aria-current={item.href === pathname ? "page" : undefined}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <ul className={styles.locales}>
          {locales.map((l) => (
            <li key={l.locale}>
              <Link
                className={styles.navLink}
                href={localizedPath(pathname, l.locale)}
                aria-current={l.locale === current ? "true" : undefined}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
