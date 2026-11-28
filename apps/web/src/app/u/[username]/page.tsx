import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { container } from "@/server/container";
import styles from "./profile.module.css";

// 主页对所有人一样，不读 Cookie，可以被 CDN 缓存
export const revalidate = 60;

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
  return (
    <main className={`gutter ${styles.page}`}>
      <div className="wrap">
        <header className={styles.head}>
          <div className={styles.avatar} aria-hidden="true">
            {profile.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className={styles.name}>{profile.displayName}</h1>
            <p className={styles.meta}>
              <span className="mono">@{profile.username}</span> · {joined}加入
            </p>
            {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
          </div>
        </header>
        <section className={styles.section}>
          <h2>发布的技能和人设</h2>
          <p className={styles.empty}>还没有发布内容。</p>
        </section>
      </div>
    </main>
  );
}
