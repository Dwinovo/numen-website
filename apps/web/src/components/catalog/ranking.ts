import type { ListSort, ResourceKind } from "@numen/catalog";
import type { Card } from "@/server/catalog";

/** 排行榜按什么排：哪种排序、榜名、说明、取哪个数 */
export interface Ranking {
  sort: ListSort;
  title: string;
  hint: string;
  /** 读屏软件读数字时跟在后面的量词 */
  unit: string;
  value: (card: Card) => number;
}

/**
 * 每种交付方式的排行榜：文件包经过本站下载，按下载数排；外链不经过本站，没有下载数，按点赞数排。
 * 只按交付方式分，不认具体类型。
 */
const RANKINGS: Record<ResourceKind["delivery"], Ranking> = {
  package: {
    sort: "downloads",
    title: "下载榜",
    hint: "按累计下载次数",
    unit: "次下载",
    value: (c) => c.downloadCount,
  },
  link: { sort: "likes", title: "点赞榜", hint: "按累计点赞数", unit: "个赞", value: (c) => c.likeCount },
};

export const rankingOf = (kind: ResourceKind): Ranking => RANKINGS[kind.delivery];
