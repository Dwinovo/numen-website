import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, requestClient } from "@/server/http";

const body = z.object({
  phone: z.string().min(5).max(20),
  purpose: z.enum(["register", "login", "change_phone", "reset_password"]),
  /** 人机验证凭证：浏览器按服务端给的挑战做完验证后带上，内容由服务商决定 */
  human: z.record(z.string(), z.string().max(4096)).optional(),
});

/**
 * 发送手机验证码。接口层只做三件事：解析参数、取上下文、调用模块。
 * 人机验证在模块里做：没带凭证会返回 identity.human_check_required 和挑战，浏览器做完验证再重试。
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    const { identity } = container();
    // 注册用的验证码：手机号已被占用就不发，省一条短信
    if (input.purpose === "register") await identity.accounts.assertPhoneAvailable(input.phone);
    const result = await identity.phoneVerification.sendCode(
      input.phone,
      input.purpose,
      requestClient(request),
      input.human,
    );
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
