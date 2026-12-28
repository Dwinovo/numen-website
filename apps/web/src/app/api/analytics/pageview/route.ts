import { z } from "zod";
import { assertSameOrigin, errorResponse } from "@/server/http";
import { recordPageview } from "@/server/site-analytics";

const body = z.object({ path: z.string().max(512), referrer: z.string().max(1024) });

/**
 * 页面浏览的统计请求（components/site/PageviewBeacon 用 sendBeacon 发来）。页面被 CDN 缓存，服务器看不到访问，
 * 所以由页面自己报。只收本站页面发来的；不回内容
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await recordPageview(request, body.parse(JSON.parse(await request.text())));
    return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
