"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./admin.module.css";

/** 后台栏目导航。布局不随路由重渲染，当前栏目在浏览器里按路径算 */
export function AdminNav({ sections }: { sections: readonly { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="管理后台">
      {sections.map((s) => (
        <Link
          key={s.href}
          className={styles.navLink}
          href={s.href}
          aria-current={pathname === s.href || pathname.startsWith(`${s.href}/`) ? "page" : undefined}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
