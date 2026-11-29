"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import type { NavItem } from "./links";

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function NavLink({
  item,
  label,
  current,
  onClick,
}: {
  item: NavItem;
  label: string;
  current?: boolean;
  onClick?: () => void;
}) {
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noopener" onClick={onClick}>
        {label}
      </a>
    );
  }
  return (
    <Link href={item.href} aria-current={current ? "page" : undefined} onClick={onClick}>
      {label}
    </Link>
  );
}

/** 宽屏主导航。页头在 layout 里不随路由重渲染，所以当前页的高亮要在浏览器里按路径算 */
export function MainNav({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="主导航">
      {items.map((item) => (
        <NavLink key={item.href} item={item} label={item.label} current={isCurrent(pathname, item.href)} />
      ))}
    </nav>
  );
}

/**
 * 页头的一行内容 + 窄屏菜单。按钮在 .wrap 里、展开的列表在 .wrap 外，所以由这个组件把两者一起渲染。
 * 菜单记下是在哪个路径打开的，跳到别的页面后自然就收起了，不用 effect。
 */
export function HeaderBar({ items, children }: { items: readonly NavItem[]; children: ReactNode }) {
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const close = () => setOpenAt(null);

  return (
    <>
      <div className="wrap">
        {children}
        <button
          className="menu-btn"
          type="button"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "关闭菜单" : "打开菜单"}
          onClick={() => setOpenAt(open ? null : pathname)}
        >
          <svg
            viewBox="0 0 20 20"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M3 6h14M3 10h14M3 14h14" />
          </svg>
        </button>
      </div>
      <ul className="mobile-nav" id="mobile-nav" hidden={!open}>
        {items.map((item) => (
          <li key={item.href}>
            <NavLink
              item={item}
              label={item.mobileLabel ?? item.label}
              current={isCurrent(pathname, item.href)}
              onClick={close}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
