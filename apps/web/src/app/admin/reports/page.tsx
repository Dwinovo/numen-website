import { CONTENT_LABELS, REPORT_REASONS } from "@numen/composition/content";
import { contentKey } from "@numen/kernel";
import { moderationPermissions, type ReportFilter, type ReportStatus } from "@numen/moderation";
import Link from "next/link";
import styles from "@/components/admin/admin.module.css";
import { formatTime } from "@/components/admin/labels";
import manage from "@/components/catalog/manage.module.css";
import { Pagination } from "@/components/catalog/Pagination";
import { ActionForm } from "@/components/forms/ActionForm";
import formStyles from "@/components/forms/forms.module.css";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { contentHrefs } from "@/server/content";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const TABS: { key: ReportFilter; label: string }[] = [
  { key: "open", label: "待处理" },
  { key: "closed", label: "已处理" },
];
const STATUS: Record<ReportStatus, string> = { open: "待处理", upheld: "成立，已下架", dismissed: "已驳回" };
const reasonLabel = new Map(REPORT_REASONS.map((r) => [r.key, r.label]));

/** 举报：同一条内容的举报合并成一组，一次处理（成立就下架，或者驳回） */
export default async function AdminReportsPage({ searchParams }: Props) {
  const { viewer, actor } = await requireSection("/admin/reports");
  const sp = await searchParams;
  const filter: ReportFilter = first(sp.filter) === "closed" ? "closed" : "open";
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1);
  const { moderation, contents, identity } = container();
  const result = await moderation.reports.queue({ filter, page }, actor);
  const targets = result.items.map((g) => g.target);
  const [infos, hrefs, canTakeDown] = await Promise.all([
    Promise.all(targets.map(async (t) => [contentKey(t), await contents.info(t)] as const)).then((e) => new Map(e)),
    contentHrefs(targets),
    identity.authorization.can(viewer.userId, moderationPermissions.contentTakedown.key),
  ]);
  const users = await usersByIds([
    ...result.items.flatMap((g) => [g.handledBy, ...g.reports.map((r) => r.reporterId)]),
    ...[...infos.values()].map((i) => i?.ownerId ?? null),
  ]);
  const name = (id: string | null | undefined) => (id ? (users.get(id)?.username ?? "未知用户") : "系统");
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (p: number) =>
    `/admin/reports?${new URLSearchParams({ filter, ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>举报</h1>
          <p className={styles.sub}>
            {filter === "open" ? `${result.total} 条内容等待处理` : `共 ${result.total} 次处理`}
            {filter === "open" && !canTakeDown && "（你可以驳回；成立并下架需要管理员）"}
          </p>
        </div>
        <nav className={styles.tabs} aria-label="筛选">
          {TABS.map((t) => (
            <Link
              key={t.key}
              className={styles.tab}
              href={`/admin/reports?filter=${t.key}`}
              aria-current={t.key === filter ? "true" : undefined}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      {result.items.length === 0 ? (
        <div className="empty">{filter === "open" ? "没有待处理的举报。" : "还没有处理记录。"}</div>
      ) : (
        <ul className={manage.cards}>
          {result.items.map((g) => {
            const key = contentKey(g.target);
            const info = infos.get(key);
            const link = hrefs.get(key);
            return (
              <li key={`${key}:${g.handledAt?.toISOString() ?? "open"}`} className={styles.panel}>
                <div className={styles.head}>
                  <div>
                    <p className={styles.sub}>
                      {CONTENT_LABELS[g.target.type] ?? g.target.type}
                      {info && ` · @${name(info.ownerId)}`}
                      {info && !info.visible && " · 现在不可见"}
                    </p>
                    <h2>{info ? link ? <Link href={link}>{info.summary}</Link> : info.summary : "（内容已不存在）"}</h2>
                  </div>
                  <span
                    className={manage.badge}
                    data-status={g.status === "open" ? "pending" : g.status === "upheld" ? "rejected" : "approved"}
                  >
                    {STATUS[g.status]}
                  </span>
                </div>
                <p className={styles.muted}>
                  {g.count} 人举报：
                  {g.reasons.map((r) => `${reasonLabel.get(r.key) ?? r.key} ${r.count}`).join("、")} ·{" "}
                  {formatTime(g.firstReportedAt)} 起
                </p>
                <ul className={styles.records}>
                  {g.reports.map((r) => (
                    <li key={r.id}>
                      <div>
                        <strong>@{name(r.reporterId)}</strong>{" "}
                        <span className={styles.muted}>
                          {reasonLabel.get(r.reason) ?? r.reason} · {formatTime(r.createdAt)}
                        </span>
                      </div>
                      {r.detail && <p>{r.detail}</p>}
                    </li>
                  ))}
                </ul>
                {g.status === "open" ? (
                  <div className={formStyles.row}>
                    {canTakeDown && (
                      <ActionForm
                        endpoint="/api/moderation/reports/resolve"
                        body={{ target: g.target, uphold: true }}
                        label="成立并下架"
                        tone="danger"
                        reason={{ label: "下架原因（会留在记录里）", required: true, field: "note" }}
                      />
                    )}
                    <ActionForm
                      endpoint="/api/moderation/reports/resolve"
                      body={{ target: g.target, uphold: false }}
                      label="驳回"
                      reason={{ label: "驳回说明（选填）", required: false, field: "note" }}
                    />
                  </div>
                ) : (
                  <p className={styles.muted}>
                    @{name(g.handledBy)} 于 {g.handledAt ? formatTime(g.handledAt) : ""} 处理
                    {g.note ? `：${g.note}` : ""}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={result.page} pages={pages} href={href} />
    </>
  );
}
