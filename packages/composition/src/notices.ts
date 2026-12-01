import type { AuthorSummary } from "@numen/identity";
import type { ContentDirectory, ContentRef, DomainEvent } from "@numen/kernel";
import type { Notice } from "@numen/notification";
import { CONTENT_LABELS, CONTENT_TYPES, type NoticeKindKey } from "./content";
import type { AppEvents } from "./events";

/** 规则查数据用的：内容目录（谁发的、标题）和作者名 */
export interface NoticeContext {
  contents: ContentDirectory;
  authors: (ids: readonly string[]) => Promise<Map<string, AuthorSummary>>;
}

type Rule<K extends keyof AppEvents> = (
  event: DomainEvent<K, AppEvents[K]>,
  ctx: NoticeContext,
) => Promise<(Notice & { kind: NoticeKindKey })[]>;

/** 每种事件产生哪些通知。加一种通知：在 content.ts 的 NOTICE_KINDS 写文案，在这里写规则 */
export type NoticeRules = { [K in keyof AppEvents]?: Rule<K> };

const EXCERPT_MAX = 60;
const excerpt = (s: string) => (s.length > EXCERPT_MAX ? `${s.slice(0, EXCERPT_MAX)}…` : s);

/** 内容的作者收到一条通知；作者自己操作的（自己删、自己撤回）不通知 */
async function toOwner(
  ctx: NoticeContext,
  event: DomainEvent<string, unknown>,
  target: ContentRef,
  notice: (info: { summary: string; what: string }) => { kind: NoticeKindKey; params: Record<string, string> },
  subject: ContentRef | null = target,
) {
  const info = await ctx.contents.info(target);
  if (!info || info.ownerId === event.actor.userId) return [];
  const { kind, params } = notice({ summary: excerpt(info.summary), what: CONTENT_LABELS[target.type] ?? "内容" });
  return [{ recipientId: info.ownerId, kind, params, subject }];
}

const resource = (id: string): ContentRef => ({ type: CONTENT_TYPES.resource, id });

export const NOTICE_RULES: NoticeRules = {
  "moderation.version_approved": (e, ctx) =>
    toOwner(ctx, e, resource(e.payload.resourceId), (i) => ({
      kind: "version_approved",
      params: { title: i.summary },
    })),

  "moderation.version_rejected": (e, ctx) =>
    toOwner(ctx, e, resource(e.payload.resourceId), (i) => ({
      kind: "version_rejected",
      params: { title: i.summary, reason: e.payload.reason },
    })),

  "moderation.content_taken_down": (e, ctx) =>
    toOwner(ctx, e, e.payload.target, (i) => ({
      kind: "content_taken_down",
      params: { what: i.what, summary: i.summary, reason: e.payload.reason },
    })),

  "moderation.content_restored": (e, ctx) =>
    toOwner(ctx, e, e.payload.target, (i) => ({
      kind: "content_restored",
      params: { what: i.what, summary: i.summary },
    })),

  // 顶层评论通知内容的作者，回复通知被回复的人
  async "engagement.comment_created"(e, ctx) {
    const comment: ContentRef = { type: CONTENT_TYPES.comment, id: e.payload.commentId };
    const [info, authors] = await Promise.all([
      ctx.contents.info(comment),
      e.actor.userId ? ctx.authors([e.actor.userId]) : Promise.resolve(new Map<string, AuthorSummary>()),
    ]);
    if (!info) return [];
    const who = (e.actor.userId && authors.get(e.actor.userId)?.displayName) || "有人";
    const text = excerpt(info.summary);
    // 回复只通知被直接回复的那个人（楼里的另一条回复也一样），不通知整楼
    if (e.payload.replyToId) {
      return toOwner(
        ctx,
        e,
        { type: CONTENT_TYPES.comment, id: e.payload.replyToId },
        () => ({ kind: "comment_replied", params: { who, excerpt: text } }),
        comment,
      );
    }
    return toOwner(
      ctx,
      e,
      e.payload.target,
      (t) => ({ kind: "resource_commented", params: { who, title: t.summary, excerpt: text } }),
      comment,
    );
  },
};

/** 会产生通知的事件 */
export const NOTICE_EVENT_TYPES = Object.keys(NOTICE_RULES) as (keyof AppEvents & string)[];

/** 一个事件产生的通知；没有规则的事件返回空 */
export async function noticesFor(event: DomainEvent, ctx: NoticeContext): Promise<Notice[]> {
  // 规则按事件类型各自带着 payload 的类型，这里按类型取出来，类型擦除只在这一处
  const rule = NOTICE_RULES[event.type as keyof AppEvents] as
    | ((event: DomainEvent, ctx: NoticeContext) => Promise<Notice[]>)
    | undefined;
  return rule ? rule(event, ctx) : [];
}
