"use client";
import { LogIn, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { openAuth } from "@/components/auth/auth-dialog";
import { authClient } from "@/lib/auth-client";
import { useViewer } from "@/lib/viewer";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { PUBLISH } from "./links";
import { useDismiss } from "./useDismiss";

/**
 * 页头右上角的账号区。在浏览器里取登录状态，页面 HTML 本身对所有人一样，可以被 CDN 缓存。
 * 没登录：一个「登录」按钮，点开是登录/注册弹窗（地址不变）。登录后：「+ 发布」和账号下拉菜单。
 */
export function AccountMenu() {
  const router = useRouter();
  const viewer = useViewer();
  const menuRef = useRef<HTMLDetailsElement>(null);
  // 换了页面、点菜单外面、按 Esc 都收起
  useDismiss(menuRef);

  if (viewer === undefined) return <span className="account-placeholder" aria-hidden="true" />;

  if (!viewer) {
    return (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth()}>
        <LogIn size={16} strokeWidth={2.25} aria-hidden="true" />
        登录
      </button>
    );
  }

  return (
    <>
      <Link className="nav-item header-publish" href={PUBLISH.href}>
        <Plus size={16} aria-hidden="true" />
        {PUBLISH.label}
      </Link>
      <details className="account-menu" ref={menuRef}>
        <summary className="btn btn-ghost btn-sm">
          <span className="account-name">{viewer.displayName}</span>
          {viewer.unread > 0 && (
            <span className="unread-badge" title={`${viewer.unread} 条未读通知`}>
              {viewer.unread > 99 ? "99+" : viewer.unread}
            </span>
          )}
        </summary>
        <ul>
          <li>
            <Link href="/notifications">
              通知
              {viewer.unread > 0 && <span className="unread-count">{viewer.unread}</span>}
            </Link>
          </li>
          <li>
            <Link href={`/u/${encodeURIComponent(viewer.username)}`}>我的主页</Link>
          </li>
          <li>
            <Link href="/me/resources">我的发布</Link>
          </li>
          <li>
            <Link href="/settings">账号设置</Link>
          </li>
          {viewer.admin && (
            <li>
              <Link href="/admin">管理后台</Link>
            </li>
          )}
          <li>
            <button
              type="button"
              onClick={async () => {
                await authClient.signOut();
                notifyViewerChanged();
                router.refresh();
              }}
            >
              退出
            </button>
          </li>
        </ul>
      </details>
    </>
  );
}
