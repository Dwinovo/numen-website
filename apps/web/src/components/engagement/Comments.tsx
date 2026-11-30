"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatRelative } from "@/components/catalog/format";
import { type ApiError, postJson } from "@/lib/api";
import { onAuthChanged } from "@/lib/auth-events";
import styles from "./engagement.module.css";
import { ReportButton, type ReportReasonOption } from "./ReportButton";

interface CommentItem {
  id: string;
  /** 这条评论作为内容的引用（举报用） */
  ref: { type: string; id: string };
  removed: boolean;
  body: string;
  createdAt: string;
  author: { username: string; displayName: string; official: boolean } | null;
  mine: boolean;
}

interface Thread extends CommentItem {
  replies: CommentItem[];
}

interface CommentsPage {
  /** 没登录是 null */
  viewer: { canModerate: boolean } | null;
  items: Thread[];
  total: number;
  page: number;
  pageSize: number;
}

interface Props {
  /** 评论挂在哪条内容下 */
  target: { type: string; id: string };
  reportReasons: readonly ReportReasonOption[];
}

/**
 * 评论区。页面本身被 CDN 缓存，评论和「我能不能删」都在浏览器里取，
 * 所以对任意一种可评论的内容都能直接放上来。
 */
export function Comments({ target, reportReasons }: Props) {
  const pathname = usePathname();
  const [data, setData] = useState<CommentsPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [replyTo, setReplyTo] = useState<string | null>(null);

  const load = useCallback(async () => {
    const query = new URLSearchParams({ type: target.type, id: target.id, page: String(page) });
    try {
      const res = await fetch(`/api/engagement/comments?${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as CommentsPage);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [target.type, target.id, page]);

  useEffect(() => {
    void load();
    return onAuthChanged(() => void load());
  }, [load]);

  const now = new Date();
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const renderItem = (c: CommentItem, threadId: string) => (
    <div className={styles.item} id={`comment-${c.id}`}>
      {c.removed ? (
        <p className={styles.removed}>这条评论已被删除</p>
      ) : (
        <>
          <div className={styles.meta}>
            {c.author ? (
              <Link className={styles.who} href={`/u/${encodeURIComponent(c.author.username)}`}>
                {c.author.displayName}
              </Link>
            ) : (
              <span className={styles.who}>已注销用户</span>
            )}
            {c.author?.official && <span className="badge badge-official">官方</span>}
            <time dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString("zh-CN")}>
              {formatRelative(new Date(c.createdAt), now)}
            </time>
          </div>
          <p className={styles.body}>{c.body}</p>
          <div className={styles.actions}>
            {data?.viewer && (
              <button type="button" className={styles.linkButton} onClick={() => setReplyTo(threadId)}>
                回复
              </button>
            )}
            {(c.mine || data?.viewer?.canModerate) && <DeleteButton id={c.id} onDone={load} />}
            {!c.mine && <ReportButton target={c.ref} reasons={reportReasons} />}
          </div>
        </>
      )}
    </div>
  );

  return (
    <section className={styles.section} aria-labelledby="comments-title">
      <h2 id="comments-title" className={styles.title}>
        评论{data && data.total > 0 ? <span className={styles.count}>{data.total}</span> : null}
      </h2>

      {data === null ? (
        <p className={styles.note}>{failed ? "评论没加载出来，刷新试试。" : "正在加载评论……"}</p>
      ) : (
        <>
          {data.viewer ? (
            <CommentForm target={target} placeholder="说点什么……" onDone={load} />
          ) : (
            <p className={styles.note}>
              <Link href={`/login?next=${encodeURIComponent(pathname)}`}>登录</Link>后参与评论
            </p>
          )}

          {data.items.length === 0 ? (
            <p className={styles.note}>还没有评论。</p>
          ) : (
            <ol className={styles.list}>
              {data.items.map((t) => (
                <li key={t.id} className={styles.thread}>
                  {renderItem(t, t.id)}
                  {t.replies.length > 0 && (
                    <ol className={styles.replies}>
                      {t.replies.map((r) => (
                        <li key={r.id}>{renderItem(r, t.id)}</li>
                      ))}
                    </ol>
                  )}
                  {replyTo === t.id && (
                    <div className={styles.replies}>
                      <CommentForm
                        target={target}
                        parentId={t.id}
                        placeholder="回复……"
                        autoFocus
                        onCancel={() => setReplyTo(null)}
                        onDone={async () => {
                          setReplyTo(null);
                          await load();
                        }}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}

          {pages > 1 && (
            <nav className={styles.pager} aria-label="评论翻页">
              <button type="button" className="btn btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                上一页
              </button>
              <span>
                {page} / {pages}
              </span>
              <button type="button" className="btn btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                下一页
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function CommentForm({
  target,
  parentId,
  placeholder,
  autoFocus,
  onDone,
  onCancel,
}: {
  target: { type: string; id: string };
  parentId?: string;
  placeholder: string;
  autoFocus?: boolean;
  onDone: () => Promise<void>;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || !body.trim()) return;
    setPending(true);
    setError(null);
    const result = await postJson("/api/engagement/comments", { target, body, ...(parentId ? { parentId } : {}) });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setBody("");
    await onDone();
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      <textarea
        rows={parentId ? 2 : 3}
        maxLength={2000}
        placeholder={placeholder}
        aria-label={placeholder}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        // biome-ignore lint/a11y/noAutofocus: 点了「回复」才出现的输入框
        autoFocus={autoFocus}
      />
      {error && (
        <p className="err" role="alert">
          {error.message}
        </p>
      )}
      <div className={styles.row}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !body.trim()}>
          {pending ? "发送中…" : "发表"}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            取消
          </button>
        )}
      </div>
    </form>
  );
}

function DeleteButton({ id, onDone }: { id: string; onDone: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      className={styles.linkButton}
      disabled={pending}
      onClick={async () => {
        if (!window.confirm("删除这条评论？")) return;
        setPending(true);
        const result = await postJson(`/api/engagement/comments/${id}/delete`, {});
        setPending(false);
        if (result.ok) await onDone();
        else window.alert(result.error.message);
      }}
    >
      删除
    </button>
  );
}
