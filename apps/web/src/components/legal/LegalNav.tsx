"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LEGAL_GROUPS } from "./docs";
import styles from "./legal.module.css";

/** 站务文件的侧栏目录。布局不随路由重渲染，当前文件在浏览器里按路径算 */
export function LegalNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="站务文件">
      {LEGAL_GROUPS.map((group) => (
        <div key={group.title} className={styles.group}>
          <h2 className={styles.groupTitle}>{group.title}</h2>
          {group.docs.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={styles.navLink}
              aria-current={pathname === href ? "page" : undefined}
            >
              <Icon aria-hidden />
              {label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
