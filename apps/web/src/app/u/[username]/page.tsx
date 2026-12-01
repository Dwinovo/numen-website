import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { OfficialBadge } from "@/components/catalog/OfficialBadge";
import { ResourceList } from "@/components/catalog/ResourceList";
import { favoritesOf, listResources, listTags } from "@/server/catalog";
import { container } from "@/server/container";
import { allKinds, kindByKey } from "@/server/kinds";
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

export default async function ProfilePage({ params }: Props) {
  const profile = await load((await params).username);
  if (!profile) notFound();

  const joined = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long" }).format(profile.joinedAt);
  const [published, favorites, tags] = await Promise.all([
    listResources({ authorId: profile.userId, pageSize: MAX_SHOWN }),
    favoritesOf(profile.userId, MAX_SHOWN),
    listTags(),
  ]);
  const tagLabels = new Map(tags.map((t) => [t.key, t.label]));
  const now = new Date();
  // 按资源类型分组，顺序和注册顺序一致；没有内容的类型不显示
  const groups = allKinds()
    .map((kind) => ({ kind, items: published.items.filter((c) => c.kind === kind.key) }))
    .filter((g) => g.items.length > 0);
  return (
    <main className={`gutter ${styles.page}`}>
      <div className="wrap">
        <header className={styles.head}>
          <div className={styles.avatar} aria-hidden="true">
            {profile.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className={styles.name}>
              {profile.displayName}
              {profile.official && <OfficialBadge className={styles.badge} />}
            </h1>
            <p className={styles.meta}>
              <span className="mono">@{profile.username}</span> · {joined}加入
            </p>
            {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
          </div>
        </header>
        {groups.length === 0 ? (
          <section className={styles.section}>
            <h2>发布的内容</h2>
            <p className={styles.empty}>还没有发布内容。</p>
          </section>
        ) : (
          groups.map(({ kind, items }) => (
            <section className={styles.section} key={kind.key}>
              <h2>
                {kind.label}
                <span className={styles.count}>{items.length}</span>
              </h2>
              <div className={styles.cards}>
                <ResourceList kindOf={kindByKey} cards={items} tagLabels={tagLabels} now={now} />
              </div>
            </section>
          ))
        )}
        {published.total > published.items.length && (
          <p className={styles.more}>
            共 {published.total} 个，这里只列出最近更新的 {published.items.length} 个。
          </p>
        )}
        <section className={styles.section}>
          <h2>
            收藏
            {favorites.items.length > 0 && <span className={styles.count}>{favorites.items.length}</span>}
          </h2>
          {favorites.items.length === 0 ? (
            <p className={styles.empty}>还没有收藏。</p>
          ) : (
            <div className={styles.cards}>
              <ResourceList kindOf={kindByKey} cards={favorites.items} tagLabels={tagLabels} now={now} />
            </div>
          )}
          {favorites.more && <p className={styles.more}>这里只列出最近收藏的 {favorites.items.length} 个。</p>}
        </section>
      </div>
    </main>
  );
}
