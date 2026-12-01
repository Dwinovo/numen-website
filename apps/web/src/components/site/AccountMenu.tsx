"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { onViewerChanged } from "@/lib/viewer-events";

interface ViewerSummary {
  username: string;
  displayName: string;
  /** 能进管理后台 */
  admin: boolean;
  /** 未读通知数 */
  unread: number;
}

/**
 * 页头右上角的账号区。在浏览器里取登录状态，页面 HTML 本身对所有人一样，可以被 CDN 缓存。
 * 登录后是一个账号下拉菜单（「发布」在主导航里）。
 */
export function AccountMenu() {
  const router = useRouter();
  const pathname = usePathname();
  const [viewer, setViewer] = useState<ViewerSummary | null | undefined>(undefined);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/identity/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { viewer: null }))
        .then((d: { viewer: ViewerSummary | null }) => alive && setViewer(d.viewer))
        .catch(() => alive && setViewer(null));
    load();
    const off = onViewerChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  // 换了页面就收起菜单；点菜单外面也收起
  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在路径变化时收起
  useEffect(() => {
    menuRef.current?.removeAttribute("open");
  }, [pathname]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const menu = menuRef.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  if (viewer === undefined) return <span className="account-placeholder" aria-hidden="true" />;

  if (!viewer) {
    return (
      <>
        <Link className="btn btn-ghost btn-sm" href="/login">
          登录
        </Link>
        <Link className="btn btn-primary btn-sm" href="/register">
          注册
        </Link>
      </>
    );
  }

  return (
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
              setViewer(null);
              router.refresh();
            }}
          >
            退出
          </button>
        </li>
      </ul>
    </details>
  );
}
