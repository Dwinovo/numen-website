import type { ResourceKind } from "@numen/catalog";
import { Crown } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Tabs } from "@/components/site/Tabs";
import type { Card } from "@/server/catalog";
import styles from "./discover.module.css";
import { formatCount, iconOf, resourceHref } from "./format";
import type { Ranking } from "./ranking";

/** 一个榜：按什么排，和已经按它排好序的前几名 */
export interface Board {
  ranking: Ranking;
  cards: readonly Card[];
}

type Props = { kind: ResourceKind; boards: readonly Board[] };

/** 前三名的名次（领奖台上金、银、铜） */
const PODIUM = 3;

/**
 * 排行榜卡片（照 21st.dev 的 Leaderboard Card）。有几个榜（下载榜、点赞榜）顶上就是一排切换标签，只有一个榜时直接写榜名。
 * 每个榜：上面是前三名的领奖台（第二、第一、第三从左到右，柱子一个比一个高），下面是完整名次列表，前三名带皇冠。
 * 领奖台的柱子从下往上长出来，名次列表一行接一行弹上来；切到另一个榜时重新播一遍。
 */
export function Leaderboard({ kind, boards }: Props) {
  const [only] = boards;
  return (
    <section className={styles.board} aria-label="排行榜">
      {boards.length > 1 ? (
        <Tabs
          label="排行榜"
          className={`tabs-line ${styles.boardTabs}`}
          tabs={boards.map((b) => ({
            key: b.ranking.sort,
            tab: b.ranking.title,
            content: <BoardBody kind={kind} board={b} />,
          }))}
        />
      ) : (
        only && (
          <>
            <h2 className={styles.boardTitle}>{only.ranking.title}</h2>
            <BoardBody kind={kind} board={only} />
          </>
        )
      )}
    </section>
  );
}

/** 一个榜的内容：领奖台、名次列表 */
function BoardBody({ kind, board: { ranking, cards } }: { kind: ResourceKind; board: Board }) {
  const ranked = cards.map((card, i) => ({ card, rank: i + 1 }));
  return (
    <div className={styles.boardBody}>
      {/* 按名次排的列表，第二名靠 CSS 挪到左边 */}
      <ol className={styles.podium} aria-label="前三名">
        {ranked.slice(0, PODIUM).map(({ card, rank }) => {
          const icon = iconOf(card.title, card.name);
          return (
            <li key={card.id} data-rank={rank}>
              <Entry kind={kind} card={card} className={styles.podiumEntry}>
                <span className={`rise-in ${styles.podiumIcon}`} style={{ background: icon.color }}>
                  <span aria-hidden="true">{icon.letter}</span>
                  <span className={styles.crownBadge} aria-hidden="true">
                    <Crown />
                  </span>
                </span>
                <span className={styles.podiumName}>{card.title}</span>
                <Value ranking={ranking} card={card} className={styles.podiumValue} />
                <span className={styles.bar} aria-hidden="true">
                  {rank}
                </span>
              </Entry>
            </li>
          );
        })}
      </ol>

      <ol className={styles.ranks} aria-label={`${ranking.title}名次`}>
        {ranked.map(({ card, rank }) => {
          const icon = iconOf(card.title, card.name);
          return (
            <li key={card.id} className="rise-in" data-rank={rank} style={{ "--i": rank } as CSSProperties}>
              <Entry kind={kind} card={card} className={styles.rankEntry}>
                <span className={styles.rankNo}>
                  <span className="vh">第</span>
                  {rank}
                  <span className="vh">名</span>
                  {rank <= PODIUM && <Crown className={styles.rankCrown} aria-hidden="true" />}
                </span>
                <span className={styles.rankIcon} style={{ background: icon.color }} aria-hidden="true">
                  {icon.letter}
                </span>
                <span className={styles.rankText}>
                  <b>{card.title}</b>
                  <small>{card.author ? `@${card.author.username}` : "已注销用户"}</small>
                </span>
                <Value ranking={ranking} card={card} className={styles.rankValue} />
              </Entry>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** 点进详情页；作者被封禁时详情页打不开，就只显示不做链接 */
function Entry({
  kind,
  card,
  className,
  children,
}: {
  kind: ResourceKind;
  card: Card;
  className: string | undefined;
  children: ReactNode;
}) {
  return card.author ? (
    <Link className={className} href={resourceHref(kind.pathSegment, card.author.username, card.name)}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  );
}

function Value({ ranking, card, className }: { ranking: Ranking; card: Card; className: string | undefined }) {
  const n = ranking.value(card);
  return (
    <span className={className} title={`${n} ${ranking.unit}`}>
      {formatCount(n)}
      <span className="vh">{ranking.unit}</span>
    </span>
  );
}
