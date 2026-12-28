import { CalendarDays, Download, Heart, Package } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { formatCount } from "@/components/catalog/format";
import { ResourceList } from "@/components/catalog/ResourceList";
import { Avatar } from "@/components/site/Avatar";
import { Tabs } from "@/components/site/Tabs";
import { type Card, favoritesOf, listResources } from "@/server/catalog";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";
import { ProfileActions } from "./ProfileActions";
import styles from "./profile.module.css";

// 主页对所有人一样，不读 Cookie，可以被 CDN 缓存
export const revalidate = 60;
// 不在构建时生成（构建时没有数据库），第一次访问时生成再缓存
export const generateStaticParams = () => [];

// 一页最多取这么多（catalog 的上限），再多的以后做分页
const MAX_SHOWN = 48;

const load = cache(async (raw: string) => {
  let username: string;
  try {
    username = decodeURIComponent(raw);
  } catch {
    return null; // 地址里有残缺的 % 编码
  }
  return container().identity.accounts.profileByUsername(username);
});

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await load((await params).username);
  return { title: profile ? `${profile.displayName}（@${profile.username}）· 言出法随` : "用户不存在 · 言出法随" };
}

/** 一栏资源卡片；只列出了一部分时下面说一句 */
function Shelf({ cards, empty, note }: { cards: readonly Card[]; empty: string; note: string | false }) {
  if (cards.length === 0) return <p className={styles.empty}>{empty}</p>;
  return (
    <>
      <ResourceList kindOf={kindByKey} cards={cards} now={new Date()} />
      {note && <p className={styles.note}>{note}</p>}
    </>
  );
}

/** 公开主页：横幅、大头像、名字和几个数字、简介，下面「发布 / 收藏」两栏 */
export default async function ProfilePage({ params }: Props) {
  const profile = await load((await params).username);
  if (!profile) notFound();

  const joined = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long" }).format(profile.joinedAt);
  const [published, favorites, stats] = await Promise.all([
    listResources({ authorId: profile.userId, pageSize: MAX_SHOWN }),
    favoritesOf(profile.userId, MAX_SHOWN),
    container().catalog.authorStats(profile.userId),
  ]);
  const meta: readonly { icon: ReactNode; text: string }[] = [
    { icon: <Package aria-hidden="true" />, text: `${stats.resources} 个资源` },
    { icon: <Download aria-hidden="true" />, text: `${formatCount(stats.downloads)} 次下载` },
    { icon: <Heart aria-hidden="true" />, text: `${formatCount(stats.likes)} 个赞` },
    { icon: <CalendarDays aria-hidden="true" />, text: `${joined}加入` },
  ];
  const count = (n: number, more: boolean) => <span className={styles.count}>{more ? `${n}+` : n}</span>;

  return (
    <main className={styles.page}>
      <div className={styles.cover} aria-hidden="true" />
      <div className="gutter">
        <div className="wrap">
          <header className={`rise-in ${styles.head}`}>
            <Avatar username={profile.username} size={128} className={styles.avatar} />
            <div className={styles.id}>
              <h1>{profile.displayName}</h1>
              <p className={`mono ${styles.handle}`}>@{profile.username}</p>
              <ul className={styles.meta}>
                {meta.map((m) => (
                  <li key={m.text}>
                    {m.icon}
                    {m.text}
                  </li>
                ))}
              </ul>
            </div>
            <ProfileActions username={profile.username} className={styles.actions} />
          </header>
          {profile.bio && <p className={`rise-in ${styles.bio}`}>{profile.bio}</p>}
          <div className={styles.shelves}>
            <Tabs
              label="主页内容"
              tabs={[
                {
                  key: "published",
                  tab: <>发布{count(published.total, false)}</>,
                  content: (
                    <Shelf
                      cards={published.items}
                      empty="还没有发布内容"
                      note={
                        published.total > published.items.length && `这里只列出最近更新的 ${published.items.length} 个`
                      }
                    />
                  ),
                },
                {
                  key: "favorites",
                  tab: <>收藏{count(favorites.items.length, favorites.more)}</>,
                  content: (
                    <Shelf
                      cards={favorites.items}
                      empty="还没有收藏"
                      note={favorites.more && `这里只列出最近收藏的 ${favorites.items.length} 个`}
                    />
                  ),
                },
              ]}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
