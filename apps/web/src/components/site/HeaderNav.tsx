"use client";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef, useState } from "react";
import { useViewer } from "@/lib/viewer";
import type { NavItem } from "./links";
import { MenuItem, MenuPanel, useMenu } from "./Menu";
import { NavIcon } from "./NavIcon";

const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function NavLink({
  item,
  className,
  current,
  onClick,
  children,
}: {
  item: NavItem;
  className?: string;
  current?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  if (item.external) {
    return (
      <a className={className} href={item.href} target="_blank" rel="noopener" onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <Link className={className} href={item.href} aria-current={current ? "page" : undefined} onClick={onClick}>
      {children}
    </Link>
  );
}

/** 鼠标移开后多久收起：留出从按钮移到菜单、经过中间那道缝的时间 */
const HOVER_CLOSE_MS = 150;

/**
 * 「发现资源」下拉：每种资源一行，图标和名字（参照 Modrinth）。能悬停的设备上鼠标移上去就展开、移开稍等一下再收起；
 * 手机和键盘点按展开。面板、过渡和列表页的排序下拉是同一套（./Menu）。
 */
function ResourceMenu({ resources }: { resources: readonly NavItem[] }) {
  const pathname = usePathname();
  const menu = useMenu();
  const closeTimer = useRef(0);
  const current = resources.some((r) => isCurrent(pathname, r.href));
  const canHover = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hoverOpen = (open: boolean) => {
    if (!canHover()) return;
    window.clearTimeout(closeTimer.current);
    if (open) menu.show();
    else closeTimer.current = window.setTimeout(menu.hide, HOVER_CLOSE_MS);
  };
  return (
    <div
      className="menu"
      ref={menu.root}
      onPointerEnter={() => hoverOpen(true)}
      onPointerLeave={() => hoverOpen(false)}
    >
      <button {...menu.triggerProps} className="nav-item" data-current={current || undefined}>
        <NavIcon name="discover" />
        发现资源
        <ChevronDown className="nav-chevron menu-chevron" size={16} aria-hidden="true" />
      </button>
      <MenuPanel {...menu.panelProps} label="发现资源">
        {resources.map((r) => (
          <MenuItem
            key={r.href}
            href={r.href}
            external={r.external}
            current={isCurrent(pathname, r.href) ? "page" : undefined}
            onSelect={menu.hide}
          >
            <NavIcon name={r.icon} />
            {r.label}
          </MenuItem>
        ))}
      </MenuPanel>
    </div>
  );
}

/** 宽屏主导航。页头在 layout 里不随路由重渲染，所以当前页的高亮要在浏览器里按路径算 */
export function MainNav({ resources, links }: { resources: readonly NavItem[]; links: readonly NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="主导航">
      <ResourceMenu resources={resources} />
      {links.map((item) => (
        <NavLink key={item.href} item={item} className="nav-item" current={isCurrent(pathname, item.href)}>
          <NavIcon name={item.icon} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * 页头的一行内容 + 窄屏菜单。按钮在 .wrap 里、展开的列表在 .wrap 外，所以由这个组件把两者一起渲染。
 * 窄屏菜单按「发现资源 / 其他入口 / 发布（登录后才有）」分组。菜单记下是在哪个路径打开的，跳到别的页面后自然就收起了，不用 effect。
 */
export function HeaderBar({
  resources,
  links,
  publish,
  children,
}: {
  resources: readonly NavItem[];
  links: readonly NavItem[];
  publish: NavItem;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const viewer = useViewer();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const close = () => setOpenAt(null);
  const row = (item: NavItem) => (
    <li key={item.href}>
      <NavLink item={item} current={isCurrent(pathname, item.href)} onClick={close}>
        <NavIcon name={item.icon} size={18} />
        {item.label}
        {item.external && <span className="ext">↗</span>}
      </NavLink>
    </li>
  );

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
      <div className="mobile-nav" id="mobile-nav" hidden={!open}>
        <p className="mobile-nav-group">发现资源</p>
        <ul>{resources.map(row)}</ul>
        <ul>
          {links.map(row)}
          {/* 发布要先登录，没登录不显示 */}
          {viewer && row(publish)}
        </ul>
      </div>
    </>
  );
}
