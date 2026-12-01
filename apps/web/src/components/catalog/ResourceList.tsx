import type { ResourceKind } from "@numen/catalog";
import Link from "next/link";
import type { Card } from "@/server/catalog";
import styles from "./catalog.module.css";
import { formatCount, formatDate, formatRelative, iconOf, resourceHref } from "./format";
import { ClockIcon, DownloadIcon, HeartIcon } from "./icons";
import { OfficialBadge } from "./OfficialBadge";

type Props = {
  /** 按资源的 kind 查类型定义；一个列表里可以混着不同类型 */
  kindOf: (key: string) => ResourceKind | undefined;
  cards: readonly Card[];
  tagLabels: ReadonlyMap<string, string>;
  /** 算「几天前」用的当前时间，由页面传入，同一页里的时间口径一致 */
  now: Date;
};

/** 资源列表：一行一个，左边图标，中间标题、简介和标签，右边下载数和更新时间 */
export function ResourceList({ kindOf, cards, tagLabels, now }: Props) {
  return (
    <ul className={styles.list}>
      {cards.map((card) => {
        const kind = kindOf(card.kind);
        return kind ? <ResourceRow key={card.id} kind={kind} card={card} tagLabels={tagLabels} now={now} /> : null;
      })}
    </ul>
  );
}

function ResourceRow({
  kind,
  card,
  tagLabels,
  now,
}: {
  kind: ResourceKind;
  card: Card;
  tagLabels: ReadonlyMap<string, string>;
  now: Date;
}) {
  const icon = iconOf(card.title, card.name);
  const { author } = card;
  // 作者被封禁时详情页和主页都打不开，这一行就不做成链接
  const href = author ? resourceHref(kind.pathSegment, author.username, card.name) : null;
  return (
    <li className={styles.row}>
      <span className={styles.rowIcon} style={{ background: icon.color }} aria-hidden="true">
        {icon.letter}
      </span>
      <div className={styles.rowHead}>
        {/* 标题链接用伪元素铺满整行，整行都能点；作者链接浮在它上面 */}
        <h2 className={styles.rowTitle}>{href ? <Link href={href}>{card.title}</Link> : card.title}</h2>
        <span className={styles.rowBy}>
          {author ? (
            <>
              <Link href={`/u/${encodeURIComponent(author.username)}`}>@{author.username}</Link>
              {author.official && <OfficialBadge />}
            </>
          ) : (
            "已注销用户"
          )}
        </span>
      </div>
      <p className={styles.rowSummary}>{card.summary}</p>
      {card.tags.length > 0 && (
        <ul className={styles.rowTags} aria-label="标签">
          {card.tags.map((t) => (
            <li key={t}>{tagLabels.get(t) ?? t}</li>
          ))}
        </ul>
      )}
      <div className={styles.rowMeta}>
        {kind.delivery === "package" && (
          <span title={`${card.downloadCount} 次下载`}>
            <DownloadIcon />
            <b>{formatCount(card.downloadCount)}</b>
            <span className="vh">次下载</span>
          </span>
        )}
        {card.likeCount > 0 && (
          <span title={`${card.likeCount} 个赞`}>
            <HeartIcon />
            <b>{formatCount(card.likeCount)}</b>
            <span className="vh">个赞</span>
          </span>
        )}
        <span title={`更新于 ${formatDate(card.lastReleasedAt)}`}>
          <ClockIcon />
          <time dateTime={card.lastReleasedAt.toISOString()}>{formatRelative(card.lastReleasedAt, now)}</time>
        </span>
      </div>
    </li>
  );
}
