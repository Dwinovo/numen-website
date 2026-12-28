import type { ListSort, ResourceKind } from "@numen/catalog";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/catalog/catalog.module.css";
import discover from "@/components/catalog/discover.module.css";
import { Leaderboard } from "@/components/catalog/Leaderboard";
import { Pagination } from "@/components/catalog/Pagination";
import { ResourceList } from "@/components/catalog/ResourceList";
import { rankingsOf } from "@/components/catalog/ranking";
import { PageHero } from "@/components/site/PageHero";
import { SelectMenu } from "@/components/site/SelectMenu";
import { listResources } from "@/server/catalog";
import { allKinds, kindByKey, kindBySegment } from "@/server/kinds";

// 资源类型是静态配置：构建时生成 /skills、/personas……，其他段直接 404，/login、/u 这些固定路由不受影响
export const dynamicParams = false;
export const generateStaticParams = () => allKinds().map((k) => ({ kind: k.pathSegment }));

const PAGE_SIZE = 20;
/** 排行榜显示前几名 */
const LEADERBOARD_SIZE = 10;

const SORTS: readonly { key: ListSort; label: string }[] = [
  { key: "recent", label: "最近更新" },
  { key: "downloads", label: "下载最多" },
  { key: "likes", label: "点赞最多" },
];

type SearchParams = Record<string, string | string[] | undefined>;
type Props = { params: Promise<{ kind: string }>; searchParams: Promise<SearchParams> };
type State = { q: string | undefined; sort: ListSort; page: number };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** 外链类资源不经过本站下载，没有下载数可排 */
const sortsFor = (kind: ResourceKind) => SORTS.filter((s) => s.key !== "downloads" || kind.delivery === "package");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const kind = kindBySegment((await params).kind);
  if (!kind) return {};
  return { title: `${kind.label} · 言出法随`, description: kind.description };
}

export default async function KindListPage({ params, searchParams }: Props) {
  const kind = kindBySegment((await params).kind);
  if (!kind) notFound();

  const sp = await searchParams;
  const state: State = {
    q: first(sp.q)?.trim().slice(0, 64) || undefined,
    sort: sortsFor(kind).find((s) => s.key === first(sp.sort))?.key ?? "recent",
    page: Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1),
  };

  // 列表和每个排行榜的前几名一起查
  const [result, ...ranked] = await Promise.all([
    listResources({ kind: kind.key, pageSize: PAGE_SIZE, ...state }),
    ...rankingsOf(kind).map((ranking) =>
      listResources({ kind: kind.key, sort: ranking.sort, pageSize: LEADERBOARD_SIZE }),
    ),
  ]);
  const boards = rankingsOf(kind).map((ranking, i) => ({ ranking, cards: ranked[i]?.items ?? [] }));
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const base = `/${kind.pathSegment}`;

  // 改一个条件时保留其余的；翻页之外的改动都回到第一页
  const href = (change: Partial<State>) => {
    const next: State = { ...state, page: 1, ...change };
    const query = new URLSearchParams();
    if (next.q) query.set("q", next.q);
    if (next.sort !== "recent") query.set("sort", next.sort);
    if (next.page > 1) query.set("page", String(next.page));
    const s = query.toString();
    return s ? `${base}?${s}` : base;
  };
  const pageHref = (page: number) => href({ page });

  return (
    <main className={`gutter ${styles.discover}`}>
      <div className="wrap">
        <PageHero wordmark={kind.wordmark} label={kind.label} intro={kind.intro} />
        <div className={discover.split}>
          {/* 还没有资源时不放排行榜 */}
          {boards.some((b) => b.cards.length > 0) && <Leaderboard kind={kind} boards={boards} />}
          <div className={styles.column}>
            {/* 搜索框和排序下拉同一行（照 Modrinth） */}
            <div className={styles.searchRow}>
              {/* 普通的 GET 表单，回车就搜，不开 JS 也能用；带上当前的排序 */}
              <search className={styles.searchArea}>
                <form action={base}>
                  <label className={styles.search}>
                    <span className="vh">搜索{kind.label}</span>
                    <Search aria-hidden="true" />
                    <input
                      type="search"
                      name="q"
                      defaultValue={state.q}
                      placeholder={`搜索${kind.label}…`}
                      maxLength={64}
                      enterKeyHint="search"
                    />
                  </label>
                  {state.sort !== "recent" && <input type="hidden" name="sort" value={state.sort} />}
                </form>
              </search>
              <SelectMenu
                label="排序"
                prefix
                options={sortsFor(kind).map((s) => ({ key: s.key, label: s.label, href: href({ sort: s.key }) }))}
                current={state.sort}
              />
            </div>

            <section className={styles.results} aria-label={`${kind.label}列表`}>
              <Pagination page={state.page} pages={pages} href={pageHref} className={styles.pagerTop} />

              {result.items.length > 0 ? (
                // 换了搜索词、排序或页码就换一个列表，进场动画重新播一遍
                <ResourceList
                  key={href({ page: state.page })}
                  kindOf={kindByKey}
                  cards={result.items}
                  now={new Date()}
                />
              ) : (
                <div className={`empty ${styles.empty}`}>
                  {result.total > 0 ? (
                    <>
                      <p>这一页没有内容了。</p>
                      <Link className="btn btn-sm" href={pageHref(1)}>
                        回到第一页
                      </Link>
                    </>
                  ) : state.q ? (
                    <>
                      <p>
                        没有找到和“{state.q}”有关的{kind.label}，换个关键词试试。
                      </p>
                      <Link className="btn btn-sm" href={href({ q: undefined })}>
                        看全部{kind.label}
                      </Link>
                    </>
                  ) : (
                    <p>还没有人发布{kind.label}，过些日子再来看看。</p>
                  )}
                </div>
              )}

              <Pagination page={state.page} pages={pages} href={pageHref} className={styles.pagerBottom} />
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
