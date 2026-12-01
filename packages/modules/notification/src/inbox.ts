import type { Db } from "@numen/db-kit";
import { type Clock, type ContentRef, isId, newId, systemClock } from "@numen/kernel";
import { and, count, desc, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { inbox } from "./db/schema";

/** 要发给某人的一条通知：种类、显示用的参数、关于哪条内容 */
export interface Notice {
  recipientId: string;
  kind: string;
  params: Record<string, string>;
  subject: ContentRef | null;
}

export interface NoticeView {
  id: string;
  kind: string;
  params: Record<string, string>;
  subject: ContentRef | null;
  read: boolean;
  createdAt: Date;
}

export interface InboxPage {
  items: NoticeView[];
  /** 下一页从哪里接着取；没有更早的了就是 null */
  nextCursor: string | null;
}

const PAGE_MAX = 50;

/**
 * 站内通知收件箱。谁、因为什么收到通知由组装入口的规则决定（订阅各模块的事件），这里只负责存、查、标已读，
 * 不认识任何具体的通知种类。
 */
export function createInbox(deps: { db: Db; clock?: Clock }) {
  const { db } = deps;
  const clock = deps.clock ?? systemClock;
  const mine = (userId: string) => eq(inbox.recipientId, userId);

  return {
    /** 投递一个事件产生的通知。事件重投时不会重复（按事件、收件人、种类去重） */
    async deliver(sourceEventId: string, notices: readonly Notice[]): Promise<void> {
      if (notices.length === 0) return;
      await db
        .insert(inbox)
        .values(
          notices.map((n) => ({
            id: newId(),
            recipientId: n.recipientId,
            kind: n.kind,
            params: n.params,
            subjectType: n.subject?.type ?? null,
            subjectId: n.subject?.id ?? null,
            sourceEventId,
            createdAt: clock.now(),
          })),
        )
        .onConflictDoNothing();
    },

    async unreadCount(userId: string): Promise<number> {
      if (!isId(userId)) return 0;
      const [row] = await db
        .select({ n: count() })
        .from(inbox)
        .where(and(mine(userId), isNull(inbox.readAt)));
      return row?.n ?? 0;
    },

    /** 最新的在前，按时间往前翻 */
    async list(userId: string, options: { cursor?: string | undefined; limit?: number } = {}): Promise<InboxPage> {
      if (!isId(userId)) return { items: [], nextCursor: null };
      const limit = Math.min(Math.max(1, options.limit ?? 30), PAGE_MAX);
      const before = options.cursor ? parseCursor(options.cursor) : null;
      const rows = await db
        .select()
        .from(inbox)
        .where(
          and(
            mine(userId),
            before
              ? or(lt(inbox.createdAt, before.at), and(eq(inbox.createdAt, before.at), lt(inbox.id, before.id)))
              : undefined,
          ),
        )
        .orderBy(desc(inbox.createdAt), desc(inbox.id))
        .limit(limit + 1);
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      return {
        items: page.map((r) => ({
          id: r.id,
          kind: r.kind,
          params: r.params,
          subject: r.subjectType && r.subjectId ? { type: r.subjectType, id: r.subjectId } : null,
          read: r.readAt !== null,
          createdAt: r.createdAt,
        })),
        nextCursor: rows.length > limit && last ? `${last.createdAt.toISOString()}_${last.id}` : null,
      };
    },

    /** 标为已读：给了 ID 只标这些（只能标自己的），没给就全部标 */
    async markRead(userId: string, ids?: readonly string[]): Promise<void> {
      if (!isId(userId)) return;
      const only = ids ? ids.filter(isId) : null;
      if (only && only.length === 0) return;
      await db
        .update(inbox)
        .set({ readAt: clock.now() })
        .where(and(mine(userId), isNull(inbox.readAt), only ? inArray(inbox.id, only) : undefined));
    },
  };
}

function parseCursor(cursor: string): { at: Date; id: string } | null {
  const [iso, id] = cursor.split("_");
  const at = new Date(iso ?? "");
  return Number.isNaN(at.getTime()) || !id || !isId(id) ? null : { at, id };
}

export type Inbox = ReturnType<typeof createInbox>;
