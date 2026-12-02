/** 登录后跳回的地址只允许站内路径，防止被拿来做开放跳转。 */
export function safeNext(value: string | null | undefined, fallback = "/"): string {
  if (!value?.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

/** 独立登录页的地址，登录后回到 next。服务端「先登录」的跳转用它；站内点「登录」不跳页面，用 openAuth() 弹窗 */
export function loginHref(next: string): string {
  return `/login?next=${encodeURIComponent(next)}`;
}
