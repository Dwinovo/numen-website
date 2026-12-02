import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, jsonWithCookies, requestClient } from "@/server/http";

const body = z.object({
  // 邮箱格式由 identity 检查（normalizeEmail），错误码 identity.email_invalid 能落到邮箱框下面
  email: z.string().min(1).max(254),
  password: z.string().min(8).max(72),
  username: z.string().min(1).max(40),
  phone: z.string().min(5).max(20),
  code: z.string().regex(/^\d{6}$/),
});

/** 注册：邮箱 + 密码 + 用户名 + 手机验证码。成功后直接登录（响应里带 Cookie）。 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    const result = await container().identity.accounts.register(input, {
      headers: request.headers,
      client: requestClient(request),
    });
    return jsonWithCookies({ userId: result.userId, username: result.username }, result.headers, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
