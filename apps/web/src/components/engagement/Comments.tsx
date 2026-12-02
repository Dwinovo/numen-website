"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { openAuth } from "@/components/auth/auth-dialog";
import { formatRelative } from "@/components/catalog/format";
import { type ApiError, postJson } from "@/lib/api";
import { onViewerChanged } from "@/lib/viewer-events";
import styles from "./engagement.module.css";
import { ReportButton, type ReportReasonOption } from "./ReportButton";

interface Person {
  username: string;
  displayName: string;
}

interface CommentItem {
  id: string;
  /** 这条评论作为内容的引用（举报用） */
  ref: { type: string; id: string };
  removed: boolean;
  body: string;
  createdAt: string;
  author: (Person & { official: boolean }) | null;
  mine: boolean;
  /** 回复的是楼里另一条回复时，被回复的人（显示成「A ▸ B」） */
  replyTo: Person | null;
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

/** 正在回复哪条：所在的楼，和直接回复的那条 */
interface ReplyTarget {
  threadId: string;
  commentId: string;
  name: string;
}

const anchorOf = (id: string) => `comment-${id}`;

/**
 * 评论区，两层：顶层评论，回复收在它下面（「展开 N 条回复」），回复楼里别人的回复显示成「A ▸ B」。
 * 页面本身被 CDN 缓存，评论和「我能不能删」都在浏览器里取，所以对任意一种可评论的内容都能直接放上来。
 */
export function Comments({ target, reportReasons }: Props) {
  const [data, setData] = useState<CommentsPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const expand = useCallback(
    (threadId: string, on = true) =>
      setOpen((prev) => {
        const next = new Set(prev);
        if (on) next.add(threadId);
        else next.delete(threadId);
        return next;
      }),
    [],
  );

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
    return onViewerChanged(() => void load());
  }, [load]);

  // 从通知等处带着 #comment-… 进来：评论是后加载的，浏览器不会自己滚过去；是回复的话先展开它那一楼
  const [anchored, setAnchored] = useState(false);
  useEffect(() => {
    if (!data || anchored) return;
    setAnchored(true);
    const id = window.location.hash.slice(1);
    if (!id.startsWith(anchorOf(""))) return;
    const thread = data.items.find((t) => t.replies.some((r) => anchorOf(r.id) === id));
    if (thread) expand(thread.id);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" }));
  }, [data, anchored, expand]);

  const now = new Date();
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const renderItem = (c: CommentItem, threadId: string) => (
    <div className={styles.item} id={anchorOf(c.id)}>
      {c.removed ? (
        <p className={styles.removed}>这条评论已被删除</p>
      ) : (
        <>
          <div className={styles.meta}>
            <PersonLink person={c.author} />
            {c.author?.official && <span className="badge badge-official">官方</span>}
            {c.replyTo && (
              <>
                <span className={styles.replyArrow} role="img" aria-label="回复">
                  ▸
                </span>
                <PersonLink person={c.replyTo} />
              </>
            )}
            <time dateTime={c.createdAt} title={new Date(c.createdAt).toLocaleString("zh-CN")}>
              {formatRelative(new Date(c.createdAt), now)}
            </time>
          </div>
          <p className={styles.body}>{c.body}</p>
          <div className={styles.actions}>
            {data?.viewer && (
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => setReplyTo({ threadId, commentId: c.id, name: c.author?.displayName ?? "已注销用户" })}
              >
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
              <button type="button" className={styles.textLink} onClick={() => openAuth()}>
                登录
              </button>
              后参与评论
            </p>
          )}

          {data.items.length === 0 ? (
            <p className={styles.note}>还没有评论。</p>
          ) : (
            <ol className={styles.list}>
              {data.items.map((t) => {
                const expanded = open.has(t.id);
                const replying = replyTo?.threadId === t.id ? replyTo : null;
                return (
                  <li key={t.id} className={styles.thread}>
                    {renderItem(t, t.id)}
                    {(t.replies.length > 0 || replying) && (
                      <div className={styles.replies}>
                        {expanded && t.replies.length > 0 && (
                          <ol className={styles.replyList}>
                            {t.replies.map((r) => (
                              <li key={r.id}>{renderItem(r, t.id)}</li>
                            ))}
                          </ol>
                        )}
                        {t.replies.length > 0 && (
                          <button
                            type="button"
                            className={styles.expand}
                            aria-expanded={expanded}
                            onClick={() => expand(t.id, !expanded)}
                          >
                            {expanded ? "收起" : `展开 ${t.replies.length} 条回复`}
                          </button>
                        )}
                        {replying && (
                          <CommentForm
                            key={replying.commentId}
                            target={target}
                            replyToId={replying.commentId}
                            placeholder={`回复 @${replying.name}`}
                            autoFocus
                            onCancel={() => setReplyTo(null)}
                            onDone={async () => {
                              setReplyTo(null);
                              expand(t.id);
                              await load();
                            }}
                          />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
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

function PersonLink({ person }: { person: Person | null }) {
  if (!person) return <span className={styles.who}>已注销用户</span>;
  return (
    <Link className={styles.who} href={`/u/${encodeURIComponent(person.username)}`}>
      {person.displayName}
    </Link>
  );
}

function CommentForm({
  target,
  replyToId,
  placeholder,
  autoFocus,
  onDone,
  onCancel,
}: {
  target: { type: string; id: string };
  /** 回复哪条评论；不给就是发顶层评论 */
  replyToId?: string;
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
    const result = await postJson("/api/engagement/comments", { target, body, ...(replyToId ? { replyToId } : {}) });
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
        rows={replyToId ? 2 : 3}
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
