/** 登录后跳回的地址只允许站内路径，防止被拿来做开放跳转。 */
export function safeNext(value: string | null | undefined, fallback = "/"): string {
  if (!value?.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
