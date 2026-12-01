import { appendEvents, type Db, type Tx } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type Authorizer,
  type Clock,
  type ContentDirectory,
  type ContentRef,
  createEvent,
  isId,
  type RateLimiter,
  systemClock,
} from "@numen/kernel";
import { and, count, desc, eq, inArray, lt, or, sql } from "drizzle-orm";
import { outbox, reaction } from "./db/schema";
import type { EngagementEvents } from "./events";
import { engagementPermissions as perms } from "./permissions";

/** 一种互动（点赞、收藏……）：叫什么、能对哪些内容类型做。由组装入口配置，模块不认识具体种类 */
export interface ReactionKind {
  label: string;
  targets: readonly string[];
}

export interface ReactionsDeps {
  db: Db;
  authz: Authorizer;
  contents: ContentDirectory;
  kinds: Readonly<Record<string, ReactionKind>>;
  rateLimiter: RateLimiter;
  clock?: Clock;
}

/** 一条内容上各种互动的数量，以及当前用户做过哪些 */
export interface ReactionState {
  counts: Record<string, number>;
  mine: Record<string, boolean>;
}

/** 某人做过某种互动的内容，最近的在前；cursor 是上一页最后一条的时间 */
export interface ReactedPage {
  items: { target: ContentRef; at: Date }[];
  nextCursor: string | null;
}

/** 每人每分钟最多点多少次（防脚本刷） */
const TOGGLE_LIMIT = { limit: 60, windowSeconds: 60 };
const PAGE_MAX = 48;

/**
 * 互动：点赞、收藏这类「某人对某条内容做了某件事」，有就是有、没有就是没有，重复做不累加。
 * 数量变了发事件，拥有内容的模块据此更新自己存的计数（排序、展示用）。
 */
export function createReactions(deps: ReactionsDeps) {
  const { db } = deps;
  const clock = deps.clock ?? systemClock;

  const kindOf = (key: string) => {
    const kind = deps.kinds[key];
    if (!kind) throw new AppError("invalid", "engagement.reaction_unknown", "没有这种操作");
    return kind;
  };
  const onTarget = (target: ContentRef) => and(eq(reaction.targetType, target.type), eq(reaction.targetId, target.id));

  const emit = (tx: Db | Tx, actor: Actor, payload: EngagementEvents["engagement.reaction_changed"]) =>
    appendEvents(tx, outbox, [createEvent("engagement.reaction_changed", payload, actor, clock.now())]);

  return {
    /** 点上或取消。已经是这个状态就什么都不做（不发事件） */
    async set(input: { target: ContentRef; kind: string; on: boolean }, actor: Actor): Promise<void> {
      const userId = actor.userId;
      if (!userId) throw new AppError("unauthorized", "request.unauthorized", "请先登录");
      await deps.authz.require(userId, perms.reactionCreate.key);
      const kind = kindOf(input.kind);
      const { target } = input;
      if (!kind.targets.includes(target.type) || !isId(target.id)) {
        throw new AppError("invalid", "engagement.reaction_not_allowed", `这里不能${kind.label}`);
      }
      const limit = await deps.rateLimiter.consume(`engagement:reaction:${userId}`, TOGGLE_LIMIT);
      if (!limit.allowed) {
        throw new AppError("rate_limited", "engagement.reaction_rate_limited", "操作太频繁，请稍后再试", {
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }
      // 只能对看得见的内容点；取消不检查，内容被下架后也能取消
      if (input.on && !(await deps.contents.info(target))?.visible) {
        throw new AppError("not_found", "engagement.target_not_found", "内容不存在或已被下架");
      }

      await db.transaction(async (tx) => {
        const key = { kind: input.kind, targetType: target.type, targetId: target.id, userId };
        const changed = input.on
          ? await tx
              .insert(reaction)
              .values({ ...key, createdAt: clock.now() })
              .onConflictDoNothing()
              .returning()
          : await tx
              .delete(reaction)
              .where(and(eq(reaction.kind, key.kind), onTarget(target), eq(reaction.userId, userId)))
              .returning();
        if (changed.length > 0) await emit(tx, actor, { target, kind: input.kind, userId, on: input.on });
      });
    },

    /** 一条内容上的数量（事件处理时现数，保证最终一致） */
    async count(target: ContentRef, kind: string): Promise<number> {
      const [row] = await db
        .select({ n: count() })
        .from(reaction)
        .where(and(eq(reaction.kind, kind), onTarget(target)));
      return row?.n ?? 0;
    },

    /** 详情页的按钮：这条内容上各种互动的数量，以及 viewer 做过哪些（没登录全是 false） */
    async state(target: ContentRef, viewerId: string | null): Promise<ReactionState> {
      const keys = Object.entries(deps.kinds)
        .filter(([, k]) => k.targets.includes(target.type))
        .map(([key]) => key);
      const counts = Object.fromEntries(keys.map((k) => [k, 0]));
      const mine = Object.fromEntries(keys.map((k) => [k, false]));
      if (keys.length === 0 || !isId(target.id)) return { counts, mine };

      const rows = await db
        .select({
          kind: reaction.kind,
          n: count(),
          me: viewerId ? sql<boolean>`bool_or(${reaction.userId} = ${viewerId})` : sql<boolean>`false`,
        })
        .from(reaction)
        .where(and(onTarget(target), inArray(reaction.kind, keys)))
        .groupBy(reaction.kind);
      for (const r of rows) {
        counts[r.kind] = r.n;
        mine[r.kind] = Boolean(r.me);
      }
      return { counts, mine };
    },

    /** 某人做过某种互动的内容（如收藏夹），最近的在前，按时间往前翻 */
    async reactedBy(input: {
      userId: string;
      kind: string;
      cursor?: string | undefined;
      limit?: number | undefined;
    }): Promise<ReactedPage> {
      kindOf(input.kind);
      if (!isId(input.userId)) return { items: [], nextCursor: null };
      const limit = Math.min(Math.max(1, input.limit ?? 24), PAGE_MAX);
      const before = input.cursor ? parseCursor(input.cursor) : null;
      const rows = await db
        .select({ type: reaction.targetType, id: reaction.targetId, at: reaction.createdAt })
        .from(reaction)
        .where(
          and(
            eq(reaction.userId, input.userId),
            eq(reaction.kind, input.kind),
            before
              ? or(
                  lt(reaction.createdAt, before.at),
                  and(eq(reaction.createdAt, before.at), lt(reaction.targetId, before.id)),
                )
              : undefined,
          ),
        )
        .orderBy(desc(reaction.createdAt), desc(reaction.targetId))
        .limit(limit + 1);
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      return {
        items: page.map((r) => ({ target: { type: r.type, id: r.id }, at: r.at })),
        nextCursor: rows.length > limit && last ? `${last.at.toISOString()}_${last.id}` : null,
      };
    },
  };
}

function parseCursor(cursor: string): { at: Date; id: string } | null {
  const [iso, id] = cursor.split("_");
  const at = new Date(iso ?? "");
  return Number.isNaN(at.getTime()) || !id || !isId(id) ? null : { at, id };
}

export type Reactions = ReturnType<typeof createReactions>;
