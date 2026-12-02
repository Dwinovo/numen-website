import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, jsonWithCookies, requestClient } from "@/server/http";

const body = z.object({
  /** 邮箱或手机号 */
  account: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(72),
});

/** 密码登录：账号可以是邮箱或手机号。成功后响应里带会话 Cookie。 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    const result = await container().identity.accounts.signIn(input, {
      headers: request.headers,
      client: requestClient(request),
    });
    return jsonWithCookies({ ok: true }, result.headers);
  } catch (error) {
    return errorResponse(error);
  }
}
