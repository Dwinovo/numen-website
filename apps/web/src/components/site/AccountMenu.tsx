"use client";
import { Bell, LayoutDashboard, LogIn, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment } from "react";
import { ACCOUNT_GROUPS, formatBadge, menuPages } from "@/components/account/sections";
import { openAuth } from "@/components/auth/auth-dialog";
import { authClient } from "@/lib/auth-client";
import { useViewer } from "@/lib/viewer";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { Avatar } from "./Avatar";
import { PUBLISH, profileHref } from "./links";
import { MenuItem, MenuPanel, MenuSeparator, useMenu } from "./Menu";

/** 菜单项的图标，和个人中心左边栏同一个尺寸 */
const ICON = 18;

/**
 * 页头右上角的账号区。在浏览器里取登录状态，页面 HTML 本身对所有人一样，可以被 CDN 缓存。
 * 没登录：一个「登录」按钮，点开是登录/注册弹窗（地址不变）。
 * 登录后：「+ 发布」、通知铃铛（带未读数）和头像；点头像展开账号菜单，菜单里的个人中心各页按 ACCOUNT_GROUPS 列。
 */
export function AccountMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const viewer = useViewer();
  // 和「发现资源」同一套下拉：换了页面、点菜单外面、按 Esc 都收起
  const menu = useMenu();

  if (viewer === undefined) return <span className="account-placeholder" aria-hidden="true" />;

  if (!viewer) {
    return (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth()}>
        <LogIn size={16} strokeWidth={2.25} aria-hidden="true" />
        登录
      </button>
    );
  }

  const current = (href: string) => (pathname === href ? ("page" as const) : undefined);
  const signOut = async () => {
    menu.hide();
    await authClient.signOut();
    notifyViewerChanged();
    router.refresh();
  };

  return (
    <>
      <Link className="nav-item header-publish" href={PUBLISH.href}>
        <Plus size={16} aria-hidden="true" />
        {PUBLISH.label}
      </Link>
      <Link
        className="header-icon header-bell"
        href="/notifications"
        aria-label={viewer.unread > 0 ? `通知（${viewer.unread} 条未读）` : "通知"}
      >
        <Bell aria-hidden="true" />
        {viewer.unread > 0 && <span className="unread-badge">{formatBadge(viewer.unread)}</span>}
      </Link>
      <div className="menu" ref={menu.root}>
        <button {...menu.triggerProps} className="avatar-trigger" aria-label="账号菜单">
          <Avatar username={viewer.username} size={32} round />
        </button>
        <MenuPanel {...menu.panelProps} label="账号" className="account-pop">
          <MenuItem href={profileHref(viewer.username)} className="account-head" onSelect={menu.hide}>
            <Avatar username={viewer.username} size={40} />
            <span className="account-id">
              <strong>{viewer.displayName}</strong>
              <small>@{viewer.username}</small>
            </span>
          </MenuItem>
          {ACCOUNT_GROUPS.map((group) => (
            <Fragment key={group.label}>
              <MenuSeparator />
              {menuPages(group).map(({ href, label, icon: Icon, count }) => {
                const n = count?.(viewer) ?? 0;
                return (
                  <MenuItem key={href} href={href} current={current(href)} onSelect={menu.hide}>
                    <Icon size={ICON} aria-hidden="true" />
                    {label}
                    {n > 0 && <span className="unread-count">{formatBadge(n)}</span>}
                  </MenuItem>
                );
              })}
            </Fragment>
          ))}
          {viewer.admin && (
            <MenuItem href="/admin" current={current("/admin")} onSelect={menu.hide}>
              <LayoutDashboard size={ICON} aria-hidden="true" />
              管理后台
            </MenuItem>
          )}
          <MenuSeparator />
          <MenuItem tone="danger" onSelect={() => void signOut()}>
            <LogOut size={ICON} aria-hidden="true" />
            退出登录
          </MenuItem>
        </MenuPanel>
      </div>
    </>
  );
}
