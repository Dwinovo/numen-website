import { CONTENT_TYPES } from "@numen/composition/content";
import type { CommentView } from "@numen/engagement";
import { engagementPermissions } from "@numen/engagement";
import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { errorResponse, mutation } from "@/server/http";

const target = z.object({ type: z.string().min(1).max(32), id: z.string().max(64) });

/**
 * 一条内容下的评论。详情页本身对所有人一样、能被 CDN 缓存，评论在浏览器里单独取，
 * 顺带告诉页面当前的人能不能发评论、哪些评论能删。
 */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const ref = target.parse({ type: params.get("type"), id: params.get("id") });
    const page = Math.max(1, Number.parseInt(params.get("page") ?? "", 10) || 1);
    const { engagement, identity } = container();
    const [result, viewer] = await Promise.all([
      engagement.comments.list(ref, { page }),
      identity.accounts.viewer(request.headers),
    ]);
    const canModerate = viewer
      ? await identity.authorization.can(viewer.userId, engagementPermissions.commentModerate.key)
      : false;
    const all = result.items.flatMap((t) => [t, ...t.replies]);
    const authors = await identity.accounts.authorsByIds(
      all.flatMap((c) => (c.replyToAuthorId ? [c.authorId, c.replyToAuthorId] : [c.authorId])),
    );
    const present = (c: CommentView) => {
      const author = authors.get(c.authorId);
      const replyTo = c.replyToAuthorId ? authors.get(c.replyToAuthorId) : undefined;
      return {
        id: c.id,
        // 评论自己在举报等流程里的引用
        ref: { type: CONTENT_TYPES.comment, id: c.id },
        removed: c.removed,
        body: c.body,
        createdAt: c.createdAt.toISOString(),
        author: author
          ? { username: author.username, displayName: author.displayName, official: author.official }
          : null,
        mine: viewer?.userId === c.authorId,
        replyTo: replyTo ? { username: replyTo.username, displayName: replyTo.displayName } : null,
      };
    };
    return NextResponse.json(
      {
        viewer: viewer ? { canModerate } : null,
        items: result.items.map((t) => ({ ...present(t), replies: t.replies.map(present) })),
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

const body = z.object({ target, body: z.string().max(4000), replyToId: z.string().max(64).optional() });

/** 发表评论，或回复 replyToId 那条评论 */
export const POST = mutation(async ({ request, actor }) => {
  const input = body.parse(await request.json());
  const created = await container().engagement.comments.create(input, actor);
  return { id: created.id };
});
