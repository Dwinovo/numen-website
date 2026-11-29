import type { ListSort, ResourceKind } from "@numen/catalog";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/catalog/catalog.module.css";
import { CheckIcon, SearchIcon } from "@/components/catalog/icons";
import { Pagination } from "@/components/catalog/Pagination";
import { ResourceList } from "@/components/catalog/ResourceList";
import { listResources, listTags } from "@/server/catalog";
import { allKinds, kindByKey, kindBySegment } from "@/server/kinds";

// 资源类型是静态配置：构建时生成 /skills、/personas……，其他段直接 404，/login、/u 这些固定路由不受影响
export const dynamicParams = false;
export const generateStaticParams = () => allKinds().map((k) => ({ kind: k.pathSegment }));

const PAGE_SIZE = 20;

const SORTS: readonly { key: ListSort; label: string }[] = [
  { key: "recent", label: "最近更新" },
  { key: "downloads", label: "下载最多" },
  { key: "likes", label: "点赞最多" },
];

type Search = Record<string, string | string[] | undefined>;
type Props = { params: Promise<{ kind: string }>; searchParams: Promise<Search> };
type State = { q: string | undefined; tags: readonly string[]; sort: ListSort; page: number };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const all = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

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
  const tagDefs = await listTags(kind.key);
  const requested = new Set(all(sp.tag));
  const state: State = {
    q: first(sp.q)?.trim().slice(0, 64) || undefined,
    // 只认这个类型适用的标签，按标签本身的顺序排，同样的筛选只有一种地址
    tags: tagDefs.filter((t) => requested.has(t.key)).map((t) => t.key),
    sort: sortsFor(kind).find((s) => s.key === first(sp.sort))?.key ?? "recent",
    page: Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1),
  };

  const result = await listResources({ kind: kind.key, pageSize: PAGE_SIZE, ...state });
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const tagLabels = new Map(tagDefs.map((t) => [t.key, t.label]));
  const filtered = state.q !== undefined || state.tags.length > 0;
  const base = `/${kind.pathSegment}`;

  // 改一个条件时保留其余的；翻页之外的改动都回到第一页
  const href = (change: Partial<State>) => {
    const next: State = { ...state, page: 1, ...change };
    const query = new URLSearchParams();
    if (next.q) query.set("q", next.q);
    for (const t of tagDefs) if (next.tags.includes(t.key)) query.append("tag", t.key);
    if (next.sort !== "recent") query.set("sort", next.sort);
    if (next.page > 1) query.set("page", String(next.page));
    const s = query.toString();
    return s ? `${base}?${s}` : base;
  };
  const toggleTag = (key: string) =>
    href({ tags: state.tags.includes(key) ? state.tags.filter((t) => t !== key) : [...state.tags, key] });
  const pageHref = (page: number) => href({ page });

  return (
    <main className={`gutter ${styles.discover}`}>
      <div className="wrap">
        <header className={styles.discoverHead}>
          <h1 className="vh">{kind.label}</h1>
          <nav className={styles.kinds} aria-label="资源类型">
            {allKinds().map((k) => (
              <Link key={k.key} href={`/${k.pathSegment}`} aria-current={k.key === kind.key ? "page" : undefined}>
                {k.label}
              </Link>
            ))}
          </nav>
          <p className={styles.kindDesc}>{kind.description}</p>
        </header>

        <div className={styles.discoverBody}>
          {/* 普通的 GET 表单，回车就搜，不开 JS 也能用；带上当前的标签和排序 */}
          <search className={styles.searchArea}>
            <form className={styles.searchForm} action={base}>
              <label className="search">
                <span className="vh">搜索{kind.label}</span>
                <SearchIcon />
                <input
                  type="search"
                  name="q"
                  defaultValue={state.q}
                  placeholder={`搜索${kind.label}…`}
                  maxLength={64}
                  enterKeyHint="search"
                />
              </label>
              {state.tags.map((t) => (
                <input key={t} type="hidden" name="tag" value={t} />
              ))}
              {state.sort !== "recent" && <input type="hidden" name="sort" value={state.sort} />}
            </form>
          </search>

          {tagDefs.length > 0 && (
            <aside className={styles.filters} aria-label="筛选">
              <div className={styles.filterHead}>
                <h2>分类</h2>
                {state.tags.length > 0 && <Link href={href({ tags: [] })}>清除</Link>}
              </div>
              <ul className={styles.filterList}>
                {tagDefs.map((t) => {
                  const on = state.tags.includes(t.key);
                  return (
                    <li key={t.key}>
                      {/* 每个选项都是链接，不开 JS 也能筛；勾上的再点一次就取消 */}
                      <Link href={toggleTag(t.key)} aria-current={on ? "true" : undefined} rel="nofollow">
                        <span className={styles.check} aria-hidden="true">
                          {on && <CheckIcon />}
                        </span>
                        {t.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </aside>
          )}

          <section className={styles.results} aria-label={`${kind.label}列表`}>
            <div className={styles.controls}>
              <nav className={styles.sort} aria-label="排序">
                {sortsFor(kind).map((s) => (
                  <Link
                    key={s.key}
                    href={href({ sort: s.key })}
                    aria-current={s.key === state.sort ? "true" : undefined}
                  >
                    {s.label}
                  </Link>
                ))}
              </nav>
              <p className={styles.count} aria-live="polite">
                {state.q ? `“${state.q}”：` : ""}
                {result.total} 个{kind.label}
                {filtered && (
                  <>
                    {" · "}
                    <Link href={base}>清除筛选</Link>
                  </>
                )}
              </p>
              <Pagination page={state.page} pages={pages} href={pageHref} className={styles.pagerTop} />
            </div>

            {result.items.length > 0 ? (
              <ResourceList kindOf={kindByKey} cards={result.items} tagLabels={tagLabels} now={new Date()} />
            ) : (
              <div className={`empty ${styles.empty}`}>
                {result.total > 0 ? (
                  <>
                    <p>这一页没有内容了。</p>
                    <Link className="btn btn-sm" href={pageHref(1)}>
                      回到第一页
                    </Link>
                  </>
                ) : filtered ? (
                  <>
                    <p>没有找到符合条件的{kind.label}。换个关键词，或者少选几个分类试试。</p>
                    <Link className="btn btn-sm" href={base}>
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
    </main>
  );
}
