/** 资源页共用的格式化。服务端和浏览器都会用到，所以不碰数据库、不依赖运行环境的时区和语言。 */

// 固定时区：页面在服务器上渲染、被 CDN 缓存，不能随服务器所在时区变
const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "Asia/Shanghai",
});
export const formatDate = (date: Date) => dateFormat.format(date);

const relativeFormat = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" });
const RELATIVE_UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86400],
  ["month", 30 * 86400],
  ["week", 7 * 86400],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
];
/** 「3 天前」「上周」这样的相对时间，不到一分钟算「刚刚」 */
export function formatRelative(date: Date, now: Date) {
  const seconds = (date.getTime() - now.getTime()) / 1000;
  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= size) return relativeFormat.format(Math.trunc(seconds / size), unit);
  }
  return "刚刚";
}

const countFormat = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });
export const formatCount = (n: number) => countFormat.format(n);

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** 资源详情页的地址：/技能段/作者/短名 */
export const resourceHref = (pathSegment: string, username: string, name: string) =>
  `/${pathSegment}/${encodeURIComponent(username)}/${encodeURIComponent(name)}`;

/** 去掉开头的 --- 元信息块。这是 Markdown 的通用写法，元信息已经单独展示，正文里不必再出现 */
export const stripFrontmatter = (text: string) => text.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, "");

const ICON_COLORS = ["#3e9f33", "#3e7cb1", "#8e5ba8", "#e0703a", "#94603a", "#2f8f83"];

/** 卡片上的方块图标：取标题第一个字，颜色按短名固定，同一个资源每次都一样 */
export function iconOf(title: string, name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
  return { letter: [...title.trim()][0]?.toUpperCase() ?? "?", color: ICON_COLORS[hash % ICON_COLORS.length] };
}
