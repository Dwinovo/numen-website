import { type Brand, CURSEFORGE, MODRINTH } from "@/components/site/brands";

/**
 * 作者作品的数据：页面上的每一处数字都从这里算，改数只改这里。
 * 来源同作者主页 dwinovo.cn（dwinovo-sites 仓库 packages/registry），全网播放是作者提供的合计。
 */

/** 内容创作（抖音「万圣 Dwin」及 B 站等）。获赞、单条最高、作品数是抖音创作者后台 2026-09-30 的导出数，全网只会更多 */
export const CREATOR = {
  /** 全网累计播放（抖音约 1800 万，加上 B 站等平台，作者提供，2026-12） */
  plays: 20_000_000,
  likes: 1_000_000,
  topPlays: 4_130_000,
  works: 130,
};

/** Chiikawa 模组在各发布平台的累计下载（2026-10-04） */
export const CHIIKAWA_DOWNLOADS: readonly { platform: Brand; count: number }[] = [
  { platform: CURSEFORGE, count: 203_160 },
  { platform: MODRINTH, count: 33_156 },
];
export const CHIIKAWA_TOTAL = CHIIKAWA_DOWNLOADS.reduce((sum, d) => sum + d.count, 0);

/**
 * 数字的写法（照作者主页 lib/format.ts）：按万、亿向下取整，写出来的数永远不比实际大；
 * 加「+」表示不少于。
 */
export function compact(value: number): string {
  if (value >= 1e8) return `${Math.floor(value / 1e7) / 10}亿`;
  if (value >= 1e4) return `${Math.floor(value / 1e4)}万`;
  return String(value);
}
export const atLeast = (value: number) => `${compact(value)}+`;
/** 千分位全写，如 236,316 */
export const grouped = (value: number) => value.toLocaleString("en-US");
