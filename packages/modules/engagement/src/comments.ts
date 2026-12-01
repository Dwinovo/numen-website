import { appendEvents, type Db, type Tx } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type Authorizer,
  type Clock,
  type ContentDirectory,
  type ContentInfo,
  type ContentProvider,
  type ContentRef,
  type ContentScanner,
  createEvent,
  isId,
  newId,
  type RateLimiter,
  systemClock,
} from "@numen/kernel";
import { and, asc, count, desc, eq, exists, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { comment, outbox } from "./db/schema";
import type { EngagementEvents } from "./events";
import { engagementPermissions as perms } from "./permissions";

export interface CommentsDeps {
  db: Db;
  authz: Authorizer;
  /** 评论挂在哪条内容下：经由内容目录确认它存在、看得见，不认识具体是哪种内容 */
  contents: ContentDirectory;
  /** 哪些内容类型可以评论（如 resource），由组装入口配置 */
  commentable: readonly string[];
  /** 发表前的检查；有检查器拒绝就不让发 */
  scanners: readonly ContentScanner[];
  rateLimiter: RateLimiter;
  clock?: Clock;
}

export interface CommentView {
  id: string;
  authorId: string;
  /** 被删除或下架、但还有回复的评论只留一个位置，正文为空 */
  removed: boolean;
  body: string;
  createdAt: Date;
  /** 回复的是同一楼里的另一条回复时，那条回复的作者（显示成「A ▸ B」）；直接回复顶层评论或本身是顶层评论时为 null */
  replyToAuthorId: string | null;
}

export interface CommentThread extends CommentView {
  /** 回复，先发的在前 */
  replies: CommentView[];
}

const BODY_MAX = 2000;
/** 每人 10 分钟最多发几条评论 */
const POST_LIMIT = { limit: 10, windowSeconds: 600 };
const PAGE_SIZE = 20;

type Event = { [K in keyof EngagementEvents]: { type: K; payload: EngagementEvents[K] } }[keyof EngagementEvents];

const notFound = () => new AppError("not_found", "engagement.comment_not_found", "评论不存在");

/** 评论：挂在任意一种可评论的内容下，只有两层：顶层评论和它下面的回复（回复的回复也在这一层，记着回复的是谁） */
export function createComments(deps: CommentsDeps) {
  const { db } = deps;
  const clock = deps.clock ?? systemClock;
  const commentable = new Set(deps.commentable);

  const emit = (tx: Db | Tx, actor: Actor, ...events: Event[]) =>
    appendEvents(
      tx,
      outbox,
      events.map((e) => createEvent(e.type, e.payload, actor, clock.now())),
    );

  const shown = and(eq(comment.status, "visible"), eq(comment.authorHidden, false));
  const onTarget = (target: ContentRef) => and(eq(comment.targetType, target.type), eq(comment.targetId, target.id));

  const view = (c: typeof comment.$inferSelect, replyToAuthorId: string | null = null): CommentView => {
    const removed = c.status !== "visible" || c.authorHidden;
    return {
      id: c.id,
      authorId: c.authorId,
      removed,
      body: removed ? "" : c.body,
      createdAt: c.createdAt,
      replyToAuthorId,
    };
  };

  async function assertTarget(target: ContentRef) {
    if (!commentable.has(target.type)) throw new AppError("invalid", "engagement.not_commentable", "这里不能评论");
    const info = isId(target.id) ? await deps.contents.info(target) : null;
    if (!info?.visible) throw new AppError("not_found", "engagement.target_not_found", "内容不存在或已被下架");
  }

  async function scan(body: string) {
    for (const scanner of deps.scanners) {
      const result = await scanner.scan([{ source: "评论", text: body }]);
      if (result.verdict === "reject") {
        throw new AppError("invalid", "engagement.comment_rejected", `评论没有发出去：${result.reasons.join("；")}`);
      }
    }
  }

  const content: ContentProvider = {
    async info(id: string): Promise<ContentInfo | null> {
      if (!isId(id)) return null;
      const [c] = await db.select().from(comment).where(eq(comment.id, id));
      if (!c) return null;
      return {
        ownerId: c.authorId,
        visible: c.status === "visible" && !c.authorHidden,
        summary: c.body.length > 80 ? `${c.body.slice(0, 80)}…` : c.body,
        parent: { type: c.targetType, id: c.targetId },
      };
    },
    async setTakenDown(id: string, takenDown: boolean) {
      // 作者自己删了的不再改回来
      await db
        .update(comment)
        .set({ status: takenDown ? "taken_down" : "visible" })
        .where(and(eq(comment.id, id), eq(comment.status, takenDown ? "visible" : "taken_down")));
    },
    async setAuthorHidden(authorId: string, hidden: boolean) {
      await db.update(comment).set({ authorHidden: hidden }).where(eq(comment.authorId, authorId));
    },
  };

  return {
    /** 评论作为站上的一种内容：举报、下架、封禁后隐藏都经由它 */
    content,

    /** 发表评论，或回复 replyToId 那条评论。回复的回复挂在同一条顶层评论下 */
    async create(
      input: { target: ContentRef; body: string; replyToId?: string | undefined },
      actor: Actor,
    ): Promise<CommentView> {
      if (actor.userId === null) throw new Error("评论要指明是谁");
      await deps.authz.require(actor.userId, perms.commentCreate.key);
      const body = input.body.trim();
      if (body === "") throw new AppError("invalid", "engagement.comment_empty", "评论不能为空");
      if (body.length > BODY_MAX) {
        throw new AppError("invalid", "engagement.comment_too_long", `评论不能超过 ${BODY_MAX} 个字`);
      }
      const target = { type: input.target.type, id: input.target.id };
      await assertTarget(target);

      let parentId: string | null = null;
      let replyToId: string | null = null;
      if (input.replyToId) {
        const [replied] = isId(input.replyToId)
          ? await db
              .select({ id: comment.id, parentId: comment.parentId })
              .from(comment)
              .where(and(eq(comment.id, input.replyToId), onTarget(target), shown))
          : [];
        if (!replied) throw new AppError("not_found", "engagement.parent_not_found", "要回复的评论不存在或已被删除");
        parentId = replied.parentId ?? replied.id;
        replyToId = replied.id;
      }

      const limit = await deps.rateLimiter.consume(`engagement:comment:${actor.userId}`, POST_LIMIT);
      if (!limit.allowed) {
        throw new AppError("rate_limited", "engagement.comment_rate_limited", "评论太频繁，请稍后再试", {
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }
      await scan(body);

      const row = {
        id: newId(),
        targetType: target.type,
        targetId: target.id,
        authorId: actor.userId,
        parentId,
        replyToId,
        body,
        createdAt: clock.now(),
      };
      const created = await db.transaction(async (tx) => {
        const [c] = await tx.insert(comment).values(row).returning();
        await emit(tx, actor, {
          type: "engagement.comment_created",
          payload: { commentId: row.id, target, parentId, replyToId },
        });
        return c!;
      });
      return view(created);
    },

    /** 删除评论：作者本人，或者有管理评论权限的人。回复留着，原评论只留一个位置 */
    async remove(commentId: string, actor: Actor): Promise<void> {
      if (actor.userId === null) throw new Error("删除评论要指明是谁");
      if (!isId(commentId)) throw notFound();
      const [c] = await db.select().from(comment).where(eq(comment.id, commentId));
      if (!c || c.status === "deleted") throw notFound();
      const own = c.authorId === actor.userId;
      if (!own) await deps.authz.require(actor.userId, perms.commentModerate.key);
      await db.transaction(async (tx) => {
        await tx.update(comment).set({ status: "deleted" }).where(eq(comment.id, c.id));
        await emit(tx, actor, {
          type: "engagement.comment_deleted",
          payload: { commentId: c.id, target: { type: c.targetType, id: c.targetId }, byModerator: !own },
        });
      });
    },

    /**
     * 一条内容下的评论，最新的顶层评论在前，每条带上全部回复。
     * 删掉的顶层评论如果还有回复就留个位置，否则不显示。
     */
    async list(
      target: ContentRef,
      query: { page?: number | undefined } = {},
    ): Promise<{ items: CommentThread[]; total: number; page: number; pageSize: number }> {
      const page = Math.max(1, Math.floor(query.page ?? 1));
      if (!isId(target.id)) return { items: [], total: 0, page, pageSize: PAGE_SIZE };
      const reply = alias(comment, "reply");
      const hasShownReply = exists(
        db
          .select({ one: sql`1` })
          .from(reply)
          .where(and(eq(reply.parentId, comment.id), eq(reply.status, "visible"), eq(reply.authorHidden, false))),
      );
      const where = and(onTarget(target), isNull(comment.parentId), sql`(${shown} or ${hasShownReply})`);
      const [tops, [totalRow]] = await Promise.all([
        db
          .select()
          .from(comment)
          .where(where)
          .orderBy(desc(comment.createdAt), desc(comment.id))
          .limit(PAGE_SIZE)
          .offset((page - 1) * PAGE_SIZE),
        db.select({ total: count() }).from(comment).where(where),
      ]);
      // 回复带上被回复的那条（只在它不是顶层评论时需要它的作者）
      const replied = alias(comment, "replied");
      const replies =
        tops.length === 0
          ? []
          : await db
              .select({ reply: comment, repliedAuthorId: replied.authorId, repliedParentId: replied.parentId })
              .from(comment)
              .leftJoin(replied, eq(replied.id, comment.replyToId))
              .where(
                and(
                  inArray(
                    comment.parentId,
                    tops.map((t) => t.id),
                  ),
                  shown,
                ),
              )
              .orderBy(asc(comment.createdAt), asc(comment.id));
      const replyView = (r: (typeof replies)[number]) =>
        view(r.reply, r.repliedParentId !== null ? r.repliedAuthorId : null);
      return {
        items: tops.map((t) => ({
          ...view(t),
          replies: replies.filter((r) => r.reply.parentId === t.id).map(replyView),
        })),
        total: totalRow?.total ?? 0,
        page,
        pageSize: PAGE_SIZE,
      };
    },
  };
}

export type Comments = ReturnType<typeof createComments>;
