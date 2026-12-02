import { LICENSES } from "@numen/composition/content";
import type { Metadata } from "next";
import Link from "next/link";
import { PublishForm } from "@/components/publish/PublishForm";
import styles from "@/components/publish/publish.module.css";
import { toFormKind } from "@/components/publish/types";
import { allKinds } from "@/server/kinds";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "发布 · 言出法随", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PublishPage({ searchParams }: Props) {
  const sp = await searchParams;
  const initial = { kind: first(sp.kind), name: first(sp.name) };
  const query = new URLSearchParams(Object.entries(initial).filter((e): e is [string, string] => !!e[1]));
  const viewer = await requireViewer(query.size > 0 ? `/publish?${query}` : "/publish");

  const kinds = allKinds();
  return (
    <main className="gutter">
      <div className={`wrap ${styles.page}`}>
        <header>
          <h1>{initial.name ? `发布新版本：${initial.name}` : "发布"}</h1>
          <p className={styles.lead}>
            分享你写的技能、人设，或者收录一个插件。提交后先经过审核，通过后公开。发过的资源要更新，再提交一个更大的版本号就行，
            也可以在<Link href="/me/resources">我的发布</Link>里找到它点「发布新版本」。
          </p>
        </header>
        <PublishForm
          kinds={kinds.map(toFormKind)}
          licenses={LICENSES.map((l) => ({ key: l.key, label: l.label }))}
          username={viewer.username}
          initial={initial}
        />
      </div>
    </main>
  );
}
