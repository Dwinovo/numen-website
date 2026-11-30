import type { ResourceStatus } from "@numen/catalog";
import { CONTENT_TYPES } from "@numen/composition/content";
import { contentKey } from "@numen/kernel";
import Link from "next/link";
import styles from "@/components/admin/admin.module.css";
import { formatTime } from "@/components/admin/labels";
import { formatCount } from "@/components/catalog/format";
import manage from "@/components/catalog/manage.module.css";
import { Pagination } from "@/components/catalog/Pagination";
import { RESOURCE_STATUS } from "@/components/catalog/status";
import { ActionForm } from "@/components/forms/ActionForm";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const STATUSES = Object.keys(RESOURCE_STATUS) as ResourceStatus[];
/** 资源在下架、举报这些流程里的引用 */
const asContent = (r: { id: string }) => ({ type: CONTENT_TYPES.resource, id: r.id });

/** 资源管理：所有状态的资源，下架和恢复都要写原因，留有记录 */
export default async function AdminResourcesPage({ searchParams }: Props) {
  const { actor } = await requireSection("/admin/resources");
  const sp = await searchParams;
  const q = first(sp.q)?.trim().slice(0, 64) || undefined;
  const status = STATUSES.find((s) => s === first(sp.status));
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1);
  const { catalog, moderation } = container();
  const result = await catalog.listForAdmin({ q, status, page });
  const [users, sanctions] = await Promise.all([
    usersByIds(result.items.map((r) => r.authorId)),
    moderation.sanctions.history(result.items.map(asContent), actor),
  ]);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (p: number) =>
    `/admin/resources?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>资源</h1>
          <p className={styles.sub}>共 {result.total} 个</p>
        </div>
        <search className={styles.toolbar}>
          <form action="/admin/resources">
            <input type="search" name="q" defaultValue={q} placeholder="短名、标题、简介" aria-label="搜索资源" />
            <select name="status" defaultValue={status ?? ""} aria-label="状态">
              <option value="">全部状态</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {RESOURCE_STATUS[s]}
                </option>
              ))}
            </select>
            <button className="btn btn-sm" type="submit">
              筛选
            </button>
          </form>
        </search>
      </div>

      {result.items.length === 0 ? (
        <div className="empty">没有符合条件的资源。</div>
      ) : (
        <div className="table-wrap">
          <table className={styles.table}>
            <thead>
              <tr>
                <th>资源</th>
                <th>作者</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((r) => {
                const kind = kindByKey(r.kind);
                const author = users.get(r.authorId);
                const last = sanctions.get(contentKey(asContent(r)))?.[0];
                const publicHref =
                  kind && author && r.status === "listed" && !r.authorHidden
                    ? `/${kind.pathSegment}/${encodeURIComponent(author.username)}/${encodeURIComponent(r.name)}`
                    : null;
                return (
                  <tr key={r.id}>
                    <td>
                      {publicHref ? (
                        <Link className={styles.cellTitle} href={publicHref}>
                          {r.title}
                        </Link>
                      ) : (
                        <span className={styles.cellTitle}>{r.title}</span>
                      )}
                      <div className={styles.muted}>
                        {kind?.label ?? r.kind} · {r.name} {r.version ?? "（没有公开的版本）"} ·{" "}
                        {formatCount(r.downloadCount)} 次下载
                      </div>
                    </td>
                    <td>
                      {author ? <Link href={`/admin/users/${r.authorId}`}>@{author.username}</Link> : "—"}
                      {r.authorHidden && <div className={styles.flag}>作者被封禁，已隐藏</div>}
                    </td>
                    <td>
                      <span className={manage.badge} data-status={r.status}>
                        {RESOURCE_STATUS[r.status]}
                      </span>
                      {last && (
                        <div className={styles.muted}>
                          {last.action === "takedown" ? "下架" : "恢复"}于 {formatTime(last.createdAt)}：{last.reason}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className={styles.actions}>
                        {r.status === "taken_down" ? (
                          <ActionForm
                            endpoint="/api/moderation/sanctions"
                            body={{ target: asContent(r), action: "restore" }}
                            label="恢复"
                            reason={{ label: "恢复原因", required: true }}
                          />
                        ) : (
                          <ActionForm
                            endpoint="/api/moderation/sanctions"
                            body={{ target: asContent(r), action: "takedown" }}
                            label="下架"
                            tone="danger"
                            reason={{
                              label: "下架原因（会留在记录里）",
                              placeholder: "比如：收到侵权投诉",
                              required: true,
                            }}
                          />
                        )}
                      </div>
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
