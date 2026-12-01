import { NOTICE_KINDS, type NoticeKind } from "@numen/composition/content";
import { contentKey } from "@numen/kernel";
import type { Metadata } from "next";
import Link from "next/link";
import { formatRelative } from "@/components/catalog/format";
import { MarkAllRead, MarkSeen } from "@/components/notifications/MarkSeen";
import styles from "@/components/notifications/notifications.module.css";
import { container } from "@/server/container";
import { contentHrefs } from "@/server/content";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "通知 · 言出法随", robots: { index: false } };

const kinds: Readonly<Record<string, NoticeKind>> = NOTICE_KINDS;

/**
 * 站内通知：最新的在前，翻页用 ?before= 游标。打开时这一页的未读会被标成已读（本次仍按未读显示）。
 * 文字和跳转都由通知种类决定（见 composition/content.ts 的 NOTICE_KINDS），这里只负责排版。
 */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const { before } = await searchParams;
  const viewer = await requireViewer("/notifications");
  const { inbox } = container().notification;
  const [page, unread] = await Promise.all([
    inbox.list(viewer.userId, { cursor: before }),
    inbox.unreadCount(viewer.userId),
  ]);
  // 已经不认识的种类（以后删掉的）直接不显示
  const items = page.items.flatMap((item) => {
    const kind = kinds[item.kind];
    return kind ? [{ ...item, kind }] : [];
  });
  const hrefs = await contentHrefs(items.flatMap((i) => (i.kind.link === "subject" && i.subject ? [i.subject] : [])));
  const hrefOf = (item: (typeof items)[number]) => {
    const { link } = item.kind;
    if (link === "subject") return item.subject ? hrefs.get(contentKey(item.subject)) : undefined;
    return link ?? undefined;
  };
  const now = new Date();

  return (
    <main className="gutter">
      <div className={styles.page}>
        <header className={styles.head}>
          <h1>通知</h1>
          {unread > 0 && <MarkAllRead />}
        </header>

        {items.length === 0 ? (
          <p className={styles.empty}>
            {before ? "没有更早的通知了。" : "还没有通知。审核结果、评论和回复会显示在这里。"}
          </p>
        ) : (
          <ul className={styles.list}>
            {items.map((item) => {
              const href = hrefOf(item);
              const text = item.kind.text(item.params);
              return (
                <li key={item.id} className={`${styles.item} ${item.read ? "" : styles.unread}`}>
                  <span className={styles.dot} aria-hidden />
                  <div>
                    <p className={styles.text}>
                      {!item.read && <span className="vh">未读：</span>}
                      {href ? <Link href={href}>{text}</Link> : text}
                    </p>
                    <p className={styles.time}>
                      <time dateTime={item.createdAt.toISOString()}>{formatRelative(item.createdAt, now)}</time>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {page.nextCursor && (
          <p className={styles.more}>
            <Link href={`/notifications?before=${encodeURIComponent(page.nextCursor)}`}>更早的通知</Link>
          </p>
        )}
        <MarkSeen ids={items.filter((i) => !i.read).map((i) => i.id)} />
      </div>
    </main>
  );
}
