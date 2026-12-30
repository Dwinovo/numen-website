import { RESOURCE_KINDS } from "@numen/composition/content";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublishForm } from "@/components/publish/PublishForm";
import styles from "@/components/publish/publish.module.css";
import type { OwnSummary } from "@/components/publish/types";
import { Card, PageHead } from "@/components/ui/blocks";
import { container } from "@/server/container";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "发布 · 言出法随", robots: { index: false } };

const DESCRIPTIONS = {
  new: { review: "提交后先审核，通过后公开。", publish: "你的账号免审，提交后直接公开。" },
  update: {
    review: "审核通过后替换线上的版本，旧版本留在版本列表里。",
    publish: "提交后直接替换线上的版本，旧版本留在版本列表里。",
  },
} as const;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * 发布页。带 ?kind=&name= 时（从「我的发布」点「发布新版本」进来）是给这个资源发新版本；
 * 资源不存在就当作发一个新的，类型照选好。
 */
export default async function PublishPage({ searchParams }: Props) {
  const sp = await searchParams;
  const kind = first(sp.kind);
  const name = first(sp.name);
  const query = new URLSearchParams(Object.entries({ kind, name }).filter((e): e is [string, string] => !!e[1]));
  const viewer = await requireViewer(query.size > 0 ? `/publish?${query}` : "/publish");

  const { catalog, moderation } = container();
  const [resources, base, policy] = await Promise.all([
    catalog.resourcesOfAuthor(viewer.userId),
    kind && name && RESOURCE_KINDS.all().some((k) => k.key === kind)
      ? catalog.ownResource(viewer.userId, kind, name)
      : null,
    moderation.review.policy({ authorId: viewer.userId }),
  ]);
  const own: OwnSummary[] = resources.flatMap((r) =>
    r.versions[0]
      ? [
          {
            kind: r.kind,
            name: r.name,
            liveFileName: r.liveFileName,
            version: r.versions[0].version,
            blocked: r.blocked,
          },
        ]
      : [],
  );

  return (
    <main className="gutter">
      <div className={`wrap ${styles.page}`}>
        <PageHead title={base ? "发布新版本" : "发布"} description={DESCRIPTIONS[base ? "update" : "new"][policy]}>
          <Link className={styles.more} href="/me/resources">
            我的发布
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </PageHead>
        {base?.blocked ? (
          <Card>
            <p>{base.blocked}</p>
            <Link className="btn btn-sm" href="/me/resources">
              去我的发布
            </Link>
          </Card>
        ) : (
          <PublishForm
            own={own}
            base={base}
            username={viewer.username}
            reviewed={policy === "review"}
            now={new Date().toISOString()}
            initialKind={kind}
          />
        )}
      </div>
    </main>
  );
}
