import type { ListSort, ResourceKind } from "@numen/catalog";
import type { Card } from "@/server/catalog";

/** 一个排行榜：按哪种排序、榜名、取哪个数 */
export interface Ranking {
  sort: ListSort;
  title: string;
  /** 读屏软件读数字时跟在后面的量词 */
  unit: string;
  value: (card: Card) => number;
}

const DOWNLOADS: Ranking = {
  sort: "downloads",
  title: "下载榜",
  unit: "次下载",
  value: (c) => c.downloadCount,
};
const LIKES: Ranking = {
  sort: "likes",
  title: "点赞榜",
  unit: "个赞",
  value: (c) => c.likeCount,
};

/**
 * 每种交付方式有哪些排行榜，第一个默认显示：文件包经过本站下载，有下载榜和点赞榜；
 * 外链不经过本站，没有下载数，只有点赞榜。只按交付方式分，不认具体类型。
 */
const RANKINGS: Record<ResourceKind["delivery"], readonly Ranking[]> = {
  package: [DOWNLOADS, LIKES],
  link: [LIKES],
};

export const rankingsOf = (kind: ResourceKind): readonly Ranking[] => RANKINGS[kind.delivery];
