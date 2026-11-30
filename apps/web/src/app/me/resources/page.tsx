import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/components/catalog/format";
import styles from "@/components/catalog/manage.module.css";
import { RESOURCE_STATUS, VERSION_STATUS } from "@/components/catalog/status";
import { ActionForm } from "@/components/forms/ActionForm";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "我的发布 · 言出法随", robots: { index: false } };

/** 作者自己的全部资源：每个版本的审核状态、被拒原因，撤回审核中的版本，发新版本 */
export default async function MyResourcesPage() {
  const viewer = await requireViewer("/me/resources");
  const resources = await container().catalog.resourcesOfAuthor(viewer.userId);

  return (
    <main className="gutter">
      <div className={`wrap ${styles.page}`}>
        <header className={styles.head}>
          <div>
            <h1>我的发布</h1>
            <p className={styles.lead}>审核结果会显示在这里。被拒的版本改好后，用更大的版本号重新提交。</p>
          </div>
          <Link className="btn btn-primary btn-sm" href="/publish">
            发布新资源
          </Link>
        </header>

        {resources.length === 0 ? (
          <div className="empty">
            <p>还没有发布过东西。</p>
            <Link className="btn btn-sm" href="/publish" style={{ marginTop: 12 }}>
              去发布
            </Link>
          </div>
        ) : (
          <ul className={styles.cards}>
            {resources.map((r) => {
              const kind = kindByKey(r.kind);
              const pending = r.versions.some((v) => v.status === "pending_review");
              const publicHref = kind
                ? `/${kind.pathSegment}/${encodeURIComponent(viewer.username)}/${encodeURIComponent(r.name)}`
                : null;
              return (
                <li key={r.id} className={styles.card}>
                  <div className={styles.cardHead}>
                    <div>
                      <h2>
                        {r.status === "listed" && publicHref ? <Link href={publicHref}>{r.title}</Link> : r.title}
                      </h2>
                      <p className={styles.meta}>
                        {kind?.label ?? r.kind} · <code>{r.name}</code> ·{" "}
                        <span className={styles.badge} data-status={r.status}>
                          {RESOURCE_STATUS[r.status]}
                        </span>
                      </p>
                    </div>
                    {r.status !== "taken_down" && !pending && (
                      <Link
                        className="btn btn-sm"
                        href={`/publish?kind=${encodeURIComponent(r.kind)}&name=${encodeURIComponent(r.name)}`}
                      >
                        发布新版本
                      </Link>
                    )}
                  </div>
                  <ol className={styles.versions}>
                    {r.versions.map((v) => (
                      <li key={v.id}>
                        <div className={styles.versionLine}>
                          <strong>{v.version}</strong>
                          <span className={styles.badge} data-status={v.status}>
                            {VERSION_STATUS[v.status]}
                          </span>
                          <time dateTime={v.createdAt.toISOString()}>{formatDate(v.createdAt)} 提交</time>
                          {v.status === "pending_review" && (
                            <ActionForm
                              endpoint={`/api/publishing/versions/${v.id}/withdraw`}
                              label="撤回"
                              confirm={`撤回 ${v.version}？撤回后不会再审核，可以改好再重新提交。`}
                            />
                          )}
                        </div>
                        {v.status === "rejected" && v.statusReason && (
                          <p className={styles.reason}>原因：{v.statusReason}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
