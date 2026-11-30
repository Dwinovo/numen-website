import { LICENSES } from "@numen/composition/content";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/admin/admin.module.css";
import { CASE_STATUS, formatTime, VERDICT } from "@/components/admin/labels";
import { FileBrowser } from "@/components/catalog/FileBrowser";
import manage from "@/components/catalog/manage.module.css";
import { ActionForm } from "@/components/forms/ActionForm";
import formStyles from "@/components/forms/forms.module.css";
import { requireSection, usersByIds } from "@/server/admin";
import { listTags } from "@/server/catalog";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";

type Props = { params: Promise<{ caseId: string }> };

const OPEN = new Set(["screening", "pending"]);

/** 审核一个版本：提交的信息、自动检查的结论、全部文件，看完通过或拒绝 */
export default async function ReviewCasePage({ params }: Props) {
  const { actor } = await requireSection("/admin/reviews");
  const { moderation, catalog } = container();
  const detail = await moderation.review.detail((await params).caseId, actor);
  if (!detail) notFound();
  const { case: c, records } = detail;
  const material = await catalog.versionForReview(c.versionId);
  const kind = kindByKey(c.kind);
  const users = await usersByIds([c.authorId, ...records.map((r) => r.actorId)]);
  const author = users.get(c.authorId);
  const tagLabels = new Map((await listTags()).map((t) => [t.key, t.label]));
  const license = material ? (LICENSES.find((l) => l.key === material.license)?.label ?? material.license) : "";

  return (
    <>
      <div className={styles.head}>
        <div>
          <p className={styles.sub}>
            <Link href="/admin/reviews">审核</Link> / {kind?.label ?? c.kind}
          </p>
          <h1>
            {c.title} <span className={styles.muted}>{c.version}</span>
          </h1>
          <p className={styles.sub}>
            {author ? <Link href={`/admin/users/${c.authorId}`}>@{author.username}</Link> : "未知作者"} ·{" "}
            <code>{c.name}</code> · {formatTime(c.submittedAt)} 提交
          </p>
        </div>
        <span className={manage.badge} data-status={c.status}>
          {CASE_STATUS[c.status]}
        </span>
      </div>

      {OPEN.has(c.status) ? (
        <section className={styles.panel} aria-label="处理">
          <h2>处理</h2>
          <p className={styles.muted}>通过后立即公开；拒绝要写原因，作者能看到，改好后可以用新版本号重新提交。</p>
          <div className={formStyles.row}>
            <ActionForm
              endpoint={`/api/moderation/cases/${c.id}/decision`}
              body={{ approve: true }}
              label="通过"
              tone="primary"
              confirm={`通过「${c.title}」${c.version}，立即公开？`}
            />
            <ActionForm
              endpoint={`/api/moderation/cases/${c.id}/decision`}
              body={{ approve: false }}
              label="拒绝"
              tone="danger"
              reason={{
                label: "拒绝原因（作者能看到）",
                placeholder: "比如：说明太简略，看不出这个技能能做什么",
                required: true,
              }}
            />
          </div>
        </section>
      ) : (
        c.reason && (
          <section className={styles.panel} aria-label="结论">
            <h2>结论</h2>
            <p>{c.reason}</p>
          </section>
        )
      )}

      <section className={styles.panel} aria-label="检查记录">
        <h2>检查记录</h2>
        {records.length === 0 ? (
          <p className={styles.muted}>
            {c.status === "screening" ? "自动检查还在进行。" : "没有配置自动检查，直接进入人工审核。"}
          </p>
        ) : (
          <ul className={styles.records}>
            {records.map((r) => {
              const who = r.actorId ? users.get(r.actorId) : undefined;
              return (
                <li key={r.step}>
                  <div>
                    <strong>{r.label}</strong>{" "}
                    <span
                      className={manage.badge}
                      data-status={r.verdict === "pass" ? "approved" : r.verdict === "reject" ? "rejected" : "pending"}
                    >
                      {VERDICT[r.verdict]}
                    </span>{" "}
                    <span className={styles.muted}>
                      {who ? `@${who.username} · ` : ""}
                      {formatTime(r.createdAt)}
                    </span>
                  </div>
                  {r.reasons.map((reason) => (
                    <p key={reason}>{reason}</p>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {material ? (
        <>
          <section className={styles.panel} aria-label="提交的信息">
            <h2>提交的信息</h2>
            <dl className={styles.facts}>
              <dt>显示名</dt>
              <dd>{material.title}</dd>
              <dt>简介</dt>
              <dd>{material.summary}</dd>
              <dt>许可证</dt>
              <dd>{license}</dd>
              <dt>标签</dt>
              <dd>{material.tags.map((t) => tagLabels.get(t) ?? t).join("、") || "—"}</dd>
              <dt>更新说明</dt>
              <dd>{material.notes || "—"}</dd>
            </dl>
          </section>
          {material.payload.delivery === "link" ? (
            <section className={styles.panel} aria-label="链接">
              <h2>链接</h2>
              <ul className={styles.links}>
                {material.payload.links.map((l) => (
                  <li key={l.url}>
                    {l.platform}：
                    <a href={l.url} target="_blank" rel="noopener noreferrer nofollow">
                      {l.url}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section aria-label="文件">
              <FileBrowser
                versionId={material.versionId}
                files={material.files.map(({ path, size }) => ({ path, size }))}
                initialPath={material.payload.readmePath}
                initialContent={null}
                preloaded={Object.fromEntries(material.files.map((f) => [f.path, f.content]))}
              />
            </section>
          )}
        </>
      ) : (
        <div className="empty">这个版本的内容找不到了。</div>
      )}
    </>
  );
}
