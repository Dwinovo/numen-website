import type { ResourceKind } from "@numen/catalog";
import { Download, Heart, History } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { profileHref } from "@/components/site/links";
import type { Card } from "@/server/catalog";
import styles from "./catalog.module.css";
import { formatCount, formatDate, formatRelative, iconOf, resourceHref } from "./format";

type Props = {
  /** 按资源的 kind 查类型定义；一个列表里可以混着不同类型 */
  kindOf: (key: string) => ResourceKind | undefined;
  cards: readonly Card[];
  /** 算「几天前」用的当前时间，由页面传入，同一页里的时间口径一致 */
  now: Date;
};

/**
 * 资源列表：一张卡片一个资源（照 Modrinth 的列表卡片）。
 * 进场时一张接一张弹上来，悬停时卡片微微抬起、图标歪一下（动效全在 CSS 里）。
 */
export function ResourceList({ kindOf, cards, now }: Props) {
  return (
    <ul className={styles.list}>
      {cards.map((card, index) => {
        const kind = kindOf(card.kind);
        return kind ? (
          // --i：第几张，进场动画按它错开
          <li key={card.id} className="rise-in" style={{ "--i": index } as CSSProperties}>
            <ResourceCard kind={kind} card={card} now={now} />
          </li>
        ) : null;
      })}
    </ul>
  );
}

/** 卡片上用到的资源信息 */
export type CardView = Pick<Card, "name" | "title" | "summary" | "downloadCount" | "likeCount" | "lastReleasedAt"> & {
  author: { username: string } | null;
};

/**
 * 一张资源卡片：左边大图标，中间标题、作者和简介，右边上面是下载数和点赞数、下面是更新时间；整张卡片点进详情页。
 * 布局跟着所在容器的宽度变（窄的时候图标和标题一行），列表和发布页右边栏的预览用的是同一张卡片。
 * preview：还没发布的预览，不做成链接。
 */
export function ResourceCard({
  kind,
  card,
  now,
  preview,
}: {
  kind: Pick<ResourceKind, "pathSegment" | "delivery">;
  card: CardView;
  now: Date;
  preview?: boolean;
}) {
  const icon = iconOf(card.title, card.name);
  const { author } = card;
  // 作者被封禁时详情页和主页都打不开，这一张就不做成链接
  const href = author && !preview ? resourceHref(kind.pathSegment, author.username, card.name) : null;
  return (
    <article className={styles.row}>
      <span className={styles.rowIcon} style={{ background: icon.color }} aria-hidden="true">
        {icon.letter}
      </span>
      <div className={styles.rowHead}>
        {/* 标题链接用伪元素铺满整张卡片，整张都能点；作者链接浮在它上面 */}
        <h2 className={styles.rowTitle}>{href ? <Link href={href}>{card.title}</Link> : card.title}</h2>
        {author && href ? (
          <Link className={styles.rowBy} href={profileHref(author.username)}>
            @{author.username}
          </Link>
        ) : (
          <span className={styles.rowBy}>{author ? `@${author.username}` : "已注销用户"}</span>
        )}
      </div>
      <p className={styles.rowSummary}>{card.summary}</p>
      <div className={styles.rowStats}>
        {kind.delivery === "package" && (
          <span title={`${card.downloadCount} 次下载`}>
            <Download aria-hidden="true" />
            {formatCount(card.downloadCount)}
            <span className="vh">次下载</span>
          </span>
        )}
        <span title={`${card.likeCount} 个赞`}>
          <Heart aria-hidden="true" />
          {formatCount(card.likeCount)}
          <span className="vh">个赞</span>
        </span>
      </div>
      <time
        className={styles.rowTime}
        dateTime={card.lastReleasedAt.toISOString()}
        title={`更新于 ${formatDate(card.lastReleasedAt)}`}
      >
        <History aria-hidden="true" />
        {formatRelative(card.lastReleasedAt, now)}
      </time>
    </article>
  );
}
