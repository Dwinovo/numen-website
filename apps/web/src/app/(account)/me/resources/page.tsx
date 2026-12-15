import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHead, Stats, Status } from "@/components/account/ui";
import { formatCount, formatRelative, iconOf, resourceHref } from "@/components/catalog/format";
import styles from "@/components/catalog/own.module.css";
import { RESOURCE_STATUS, VERSION_STATUS, VERSION_TONE } from "@/components/catalog/status";
import { ActionForm } from "@/components/forms/ActionForm";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "我的发布 · 言出法随", robots: { index: false } };

const publishHref = (kind: string, name: string) =>
  `/publish?kind=${encodeURIComponent(kind)}&name=${encodeURIComponent(name)}`;

/**
 * 作者自己的全部资源：上面几个合计，下面一张表，每个资源一行，看最新版本的审核状态和被拒原因，
 * 撤回审核中的版本，发新版本。
 */
export default async function MyResourcesPage() {
  const viewer = await requireViewer("/me/resources");
  const resources = await container().catalog.resourcesOfAuthor(viewer.userId);
  const sum = (pick: (r: (typeof resources)[number]) => number) => resources.reduce((n, r) => n + pick(r), 0);
  const now = new Date();
  const newResource = (
    <Link className="btn btn-primary btn-sm" href="/publish">
      <Plus size={16} aria-hidden="true" />
      发布新资源
    </Link>
  );

  if (resources.length === 0) {
    return (
      <>
        <PageHead title="我的发布" />
        <Empty action={newResource}>还没有发布过东西</Empty>
      </>
    );
  }

  return (
    <>
      <PageHead title="我的发布">{newResource}</PageHead>
      <Stats
        items={[
          { label: "资源", value: resources.length },
          { label: "总下载", value: formatCount(sum((r) => r.downloadCount)) },
          { label: "获赞", value: formatCount(sum((r) => r.likeCount)) },
          { label: "审核中", value: sum((r) => (r.versions[0]?.status === "pending_review" ? 1 : 0)) },
        ]}
      />
      <Card flush>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>资源</th>
                <th>最新版本</th>
                <th>状态</th>
                <th>下载</th>
                <th>提交</th>
                <th>
                  <span className="vh">操作</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {resources.map((r) => {
                const kind = kindByKey(r.kind);
                const latest = r.versions[0];
                const icon = iconOf(r.title, r.name);
                const href =
                  r.status === "listed" && kind ? resourceHref(kind.pathSegment, viewer.username, r.name) : null;
                return (
                  <tr key={r.id}>
                    <td>
                      <div className={styles.resource}>
                        <span className={styles.icon} style={{ background: icon.color }} aria-hidden="true">
                          {icon.letter}
                        </span>
                        <div>
                          <strong>{href ? <Link href={href}>{r.title}</Link> : r.title}</strong>
                          <span>
                            {kind?.label ?? r.kind}
                            {r.status !== "listed" && (
                              <span className="tag" data-tone={r.status === "taken_down" ? "destructive" : undefined}>
                                {RESOURCE_STATUS[r.status]}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="mono">{latest?.version ?? "—"}</td>
                    <td>
                      {latest && <Status tone={VERSION_TONE[latest.status]}>{VERSION_STATUS[latest.status]}</Status>}
                      {latest?.status === "rejected" && latest.statusReason && (
                        <p className={styles.reason}>{latest.statusReason}</p>
                      )}
                    </td>
                    <td className={styles.num}>{kind?.delivery === "package" ? formatCount(r.downloadCount) : "—"}</td>
                    <td className={styles.when}>
                      {latest && (
                        <time dateTime={latest.createdAt.toISOString()}>{formatRelative(latest.createdAt, now)}</time>
                      )}
                    </td>
                    <td className={styles.actions}>
                      {latest?.status === "pending_review" ? (
                        <ActionForm
                          endpoint={`/api/publishing/versions/${latest.id}/withdraw`}
                          label="撤回"
                          confirm={`撤回 ${latest.version}？撤回后不会再审核，可以改好再重新提交。`}
                        />
                      ) : (
                        r.status !== "taken_down" && (
                          <Link className="btn btn-sm" href={publishHref(r.kind, r.name)}>
                            发新版本
                          </Link>
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
