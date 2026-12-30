"use client";
import { Check, Send, X } from "lucide-react";
import { ResourceCard } from "@/components/catalog/ResourceList";
import type { ApiError } from "@/lib/api";
import { ProblemList } from "./parts";
import styles from "./publish.module.css";
import type { Base } from "./types";
import type { Draft } from "./useDraft";

/**
 * 右边栏：列表里会怎么显示（和列表用同一张卡片）、提交前检查（每一步一行）、提交按钮。
 * 全部来自 useDraft 的同一份检查结果。
 */
export function SidePanel({
  draft,
  base,
  username,
  now,
  reviewed,
  pending,
  error,
}: {
  draft: Draft;
  base: Base | null;
  username: string;
  now: Date;
  /** 这个作者的提交要不要审核（免审的官方账号直接公开） */
  reviewed: boolean;
  pending: boolean;
  error: ApiError | null;
}) {
  const { kind, meta, values } = draft;
  const title = meta?.title ?? (values.title.trim() || draft.defaultTitle);
  const summary = meta?.summary ?? values.summary.trim();
  const live = base?.liveVersion ?? null;
  const verb = reviewed ? "提交" : "发布";
  const label = draft.previous ? `${verb} ${draft.version}` : reviewed ? "提交审核" : "发布";
  const fine = draft.sections.some((s) => s.state === "bad")
    ? "改好标红的地方才能提交"
    : !reviewed
      ? "你的账号免审，提交后直接公开"
      : live
        ? `审核期间线上仍是 ${live}`
        : "通常一两天内有结果，会发到通知里";

  return (
    <aside className={styles.side}>
      <section className={`rise-in ${styles.panel}`} aria-label="提交">
        <h3>列表里会这样显示</h3>
        <div className={styles.preview}>
          {title ? (
            <ResourceCard
              kind={kind}
              card={{
                name: meta?.name ?? draft.input.name ?? "",
                title,
                summary,
                downloadCount: base?.downloadCount ?? 0,
                likeCount: base?.likeCount ?? 0,
                lastReleasedAt: now,
                author: { username },
              }}
              now={now}
              preview
            />
          ) : (
            <div className={styles.skeleton} aria-hidden="true">
              <span />
              <div>
                <i />
                <i />
                <i />
              </div>
            </div>
          )}
        </div>

        <h3>提交前检查</h3>
        <ul className={styles.checks}>
          {draft.sections.map((s) => (
            <li key={s.key} data-state={s.state}>
              <span className={styles.checkDot} aria-hidden="true">
                {s.state === "ok" && <Check />}
                {s.state === "bad" && <X />}
              </span>
              <span className={styles.checkText}>{s.text}</span>
              {s.count && <span className={styles.checkCount}>{s.count}</span>}
              <span className="vh">
                {s.state === "ok" ? "（通过）" : s.state === "bad" ? "（有问题）" : "（未完成）"}
              </span>
            </li>
          ))}
        </ul>

        {error && (
          <div className={styles.error} role="alert">
            <p>{error.message}</p>
            {error.problems && error.problems.length > 1 && <ProblemList items={error.problems} />}
          </div>
        )}

        <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending || !draft.ready}>
          <Send size={16} aria-hidden="true" />
          {pending ? "提交中…" : label}
        </button>
        <p className={styles.fine}>{fine}</p>
      </section>
    </aside>
  );
}
