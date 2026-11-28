"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { onAuthChanged } from "@/lib/auth-events";

interface ViewerSummary {
  username: string;
  displayName: string;
}

/**
 * 页头右上角的账号区。在浏览器里取登录状态，页面 HTML 本身对所有人一样，可以被 CDN 缓存。
 */
export function AccountMenu() {
  const router = useRouter();
  const [viewer, setViewer] = useState<ViewerSummary | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/identity/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { viewer: null }))
        .then((d: { viewer: ViewerSummary | null }) => alive && setViewer(d.viewer))
        .catch(() => alive && setViewer(null));
    load();
    const off = onAuthChanged(load);
    return () => {
      alive = false;
      off();
    };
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
    <>
      <Link className="btn btn-ghost btn-sm" href={`/u/${viewer.username}`}>
        {viewer.displayName}
      </Link>
      <button
        className="btn btn-sm"
        type="button"
        onClick={async () => {
          await authClient.signOut();
          setViewer(null);
          router.refresh();
        }}
      >
        退出
      </button>
    </>
  );
}
