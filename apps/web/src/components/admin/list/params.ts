/**
 * 后台列表的地址参数：搜索词、筛选、排序、页码都放在地址里（刷新、分享、返回都保持）。
 * 服务端读参数、拼分页和排序链接，浏览器里的筛选栏改参数，都用这里的函数。
 */
export type SearchParams = Record<string, string | string[] | undefined>;

/** 一个参数的值（多个取第一个），去掉首尾空白，空的当作没有 */
export function param(sp: SearchParams, name: string, maxLength = 64): string | undefined {
  const raw = sp[name];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, maxLength);
  return value || undefined;
}

/** 只认给定的几个值，别的当作没有 */
export function oneOf<T extends string>(sp: SearchParams, name: string, allowed: readonly T[]): T | undefined {
  const value = param(sp, name);
  return allowed.find((a) => a === value);
}

export function pageOf(sp: SearchParams): number {
  return Math.max(1, Number.parseInt(param(sp, "page") ?? "", 10) || 1);
}

/**
 * 在当前参数上改几项，得到新地址。值为 undefined 的去掉；除了翻页本身，改了任何条件都回到第一页
 */
export function listHref(
  path: string,
  current: Readonly<Record<string, string | undefined>>,
  patch: Readonly<Record<string, string | undefined>>,
) {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries({ ...current, ...patch })) {
    if (value !== undefined && value !== "") next[key] = value;
  }
  if (!("page" in patch)) delete next.page;
  if (next.page === "1") delete next.page;
  const query = new URLSearchParams(next).toString();
  return query ? `${path}?${query}` : path;
}
