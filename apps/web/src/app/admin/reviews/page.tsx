import type { QueueFilter } from "@numen/moderation";
import Link from "next/link";
import styles from "@/components/admin/admin.module.css";
import { CASE_STATUS, formatTime } from "@/components/admin/labels";
import manage from "@/components/catalog/manage.module.css";
import { Pagination } from "@/components/catalog/Pagination";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const TABS: { key: QueueFilter; label: string }[] = [
  { key: "open", label: "待处理" },
  { key: "decided", label: "已处理" },
];

/** 审核队列：待处理的先来先审，被自动检查标记的排在最前 */
export default async function ReviewsPage({ searchParams }: Props) {
  const { actor } = await requireSection("/admin/reviews");
  const sp = await searchParams;
  const filter: QueueFilter = first(sp.filter) === "decided" ? "decided" : "open";
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1);
  const result = await container().moderation.review.queue({ filter, page }, actor);
  const users = await usersByIds(result.items.flatMap((c) => [c.authorId, c.decidedBy]));
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (p: number) =>
    `/admin/reviews?${new URLSearchParams({ filter, ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>审核</h1>
          <p className={styles.sub}>
            {filter === "open" ? `${result.total} 个版本等待处理` : `共 ${result.total} 条处理记录`}
          </p>
        </div>
        <nav className={styles.tabs} aria-label="筛选">
          {TABS.map((t) => (
            <Link
              key={t.key}
              className={styles.tab}
              href={`/admin/reviews?filter=${t.key}`}
              aria-current={t.key === filter ? "true" : undefined}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      {result.items.length === 0 ? (
        <div className="empty">{filter === "open" ? "没有待处理的版本。" : "还没有处理记录。"}</div>
      ) : (
        <div className="table-wrap">
          <table className={styles.table}>
            <thead>
              <tr>
                <th>资源</th>
                <th>作者</th>
                <th>提交时间</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((c) => {
                const author = users.get(c.authorId);
                const decider = c.decidedBy ? users.get(c.decidedBy) : undefined;
                return (
                  <tr key={c.id}>
                    <td>
                      <Link className={styles.cellTitle} href={`/admin/reviews/${c.id}`}>
                        {c.title}
                      </Link>
                      <div className={styles.muted}>
                        {kindByKey(c.kind)?.label ?? c.kind} · {c.name} {c.version}
                      </div>
                      {c.flagged && <span className={styles.flag}>自动检查标记</span>}
                    </td>
                    <td>{author ? `@${author.username}` : "—"}</td>
                    <td>{formatTime(c.submittedAt)}</td>
                    <td>
                      <span className={manage.badge} data-status={c.status}>
                        {CASE_STATUS[c.status]}
                      </span>
                      {c.decidedAt && (
                        <div className={styles.muted}>
                          {decider ? `@${decider.username}` : "自动"} · {formatTime(c.decidedAt)}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={result.page} pages={pages} href={href} />
    </>
  );
}
