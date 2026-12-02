import "server-only";
import type { Viewer } from "@numen/identity";
import type { Actor } from "@numen/kernel";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { loginHref } from "@/lib/safe-next";
import { container } from "./container";

/**
 * 需要登录的页面（发布、我的发布、管理后台）用。读了 Cookie，这些页面都是动态渲染、不被 CDN 缓存的。
 * 公开页面不要调这里，账号区在浏览器里取登录状态。
 */
export const currentViewer = cache(async (): Promise<Viewer | null> => {
  // 先读请求头：这一步让 Next 知道页面是动态的，构建时不预渲染，也就不会去连数据库
  const requestHeaders = await headers();
  return container().identity.accounts.viewer(requestHeaders);
});

/** 没登录就去登录页，登录后回到 next */
export async function requireViewer(next: string): Promise<Viewer> {
  const viewer = await currentViewer();
  if (!viewer) redirect(loginHref(next));
  return viewer;
}

/** 页面里读数据时的操作人；页面不改数据，不记客户端 */
export const readerActor = (viewer: Viewer): Actor => ({ userId: viewer.userId, client: null });
