import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { errorResponse, mutation } from "@/server/http";

const target = z.object({ type: z.string().min(1).max(32), id: z.string().max(64) });

/**
 * 一条内容上的点赞、收藏数量，以及当前的人点过哪些。详情页本身能被 CDN 缓存，这些在浏览器里单独取。
 */
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const ref = target.parse({ type: params.get("type"), id: params.get("id") });
    const { engagement, identity } = container();
    const viewer = await identity.accounts.viewer(request.headers);
    const state = await engagement.reactions.state(ref, viewer?.userId ?? null);
    return NextResponse.json(
      { ...state, signedIn: viewer !== null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

const body = z.object({ target, kind: z.string().min(1).max(32), on: z.boolean() });

/** 点上或取消一种互动 */
export const POST = mutation(async ({ request, actor }) => {
  const input = body.parse(await request.json());
  await container().engagement.reactions.set(input, actor);
});
