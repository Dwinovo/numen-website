import { NOTICE_KINDS, type NoticeKind } from "@numen/composition/content";
import { contentKey } from "@numen/kernel";
import { Check, type LucideIcon, MessageSquare, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHead, Tile, type Tone } from "@/components/account/ui";
import { formatRelative } from "@/components/catalog/format";
import { MarkAllRead, MarkSeen } from "@/components/notifications/MarkSeen";
import styles from "@/components/notifications/notifications.module.css";
import { container } from "@/server/container";
import { contentHrefs } from "@/server/content";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "通知 · 言出法随", robots: { index: false } };

const kinds: Readonly<Record<string, NoticeKind>> = NOTICE_KINDS;

/** 通知前面的图标方块：按这种通知是好消息、坏消息还是别人说的话 */
const LOOKS: Record<NoticeKind["tone"], { icon: LucideIcon; tone: Tone }> = {
  positive: { icon: Check, tone: "accent" },
  negative: { icon: X, tone: "danger" },
  message: { icon: MessageSquare, tone: "info" },
};

/**
 * 站内通知：最新的在前，翻页用 ?before= 游标。打开时这一页的未读会被标成已读（本次仍按未读显示）。
 * 文字、引出来的原文、好坏和跳转都由通知种类决定（见 composition/content.ts 的 NOTICE_KINDS），这里只负责排版。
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
    <>
      <PageHead title="通知">{unread > 0 && <MarkAllRead />}</PageHead>

      {items.length === 0 ? (
        <Empty>{before ? "没有更早的通知了" : "还没有通知"}</Empty>
      ) : (
        <Card flush>
          <ul className={styles.list}>
            {items.map((item) => {
              const href = hrefOf(item);
              const text = item.kind.text(item.params);
              const quote = item.kind.quote?.(item.params);
              return (
                <li key={item.id} className={styles.item} data-unread={!item.read || undefined}>
                  <span className={styles.dot} aria-hidden="true" />
                  <Tile {...LOOKS[item.kind.tone]} />
                  <div className={styles.body}>
                    <p className={styles.text}>
                      {!item.read && <span className="vh">未读：</span>}
                      {href ? <Link href={href}>{text}</Link> : text}
                    </p>
                    {quote && <blockquote className={styles.quote}>{quote}</blockquote>}
                  </div>
                  <time className={styles.time} dateTime={item.createdAt.toISOString()}>
                    {formatRelative(item.createdAt, now)}
                  </time>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {page.nextCursor && (
        <p className={styles.more}>
          <Link className="btn btn-sm" href={`/notifications?before=${encodeURIComponent(page.nextCursor)}`}>
            更早的通知
          </Link>
        </p>
      )}
      <MarkSeen ids={items.filter((i) => !i.read).map((i) => i.id)} />
    </>
  );
}
