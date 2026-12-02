import { CONTACT_CHANNELS } from "@numen/identity";
import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, jsonWithCookies, requestClient } from "@/server/http";

const body = z.object({
  channel: z.enum(CONTACT_CHANNELS),
  target: z.string().min(3).max(254),
  code: z.string().regex(/^\d{6}$/),
});

/** 验证码登录：验证码先经 /api/identity/codes（purpose: login）发出。成功后响应里带会话 Cookie。 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    const result = await container().identity.accounts.signInWithCode(input, {
      headers: request.headers,
      client: requestClient(request),
    });
    return jsonWithCookies({ ok: true }, result.headers);
  } catch (error) {
    return errorResponse(error);
  }
}
