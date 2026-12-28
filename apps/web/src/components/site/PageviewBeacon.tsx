"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * 每打开一个页面（含站内跳转）给统计接口报一次：只报路径和来源。页面被 CDN 缓存，服务器自己看不到访问。
 * 来源只在第一次打开时有意义（之后都是站内跳转）
 */
export function PageviewBeacon() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    const referrer = first.current ? document.referrer : "";
    first.current = false;
    const payload = JSON.stringify({ path: pathname, referrer });
    if (!navigator.sendBeacon?.("/api/analytics/pageview", payload)) {
      void fetch("/api/analytics/pageview", { method: "POST", body: payload, keepalive: true }).catch(() => {});
    }
  }, [pathname]);
  return null;
}
