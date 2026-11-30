import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, requestClient } from "@/server/http";

const body = z.object({
  phone: z.string().min(5).max(20),
  purpose: z.enum(["register", "login", "change_phone", "reset_password"]),
});

/**
 * 发送手机验证码。接口层只做三件事：解析参数、取上下文、调用模块。
 * 人机验证（腾讯云验证码）接入后加在这里。
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    const { identity } = container();
    // 注册用的验证码：手机号已被占用就不发，省一条短信
    if (input.purpose === "register") await identity.accounts.assertPhoneAvailable(input.phone);
    const result = await identity.phoneVerification.sendCode(input.phone, input.purpose, requestClient(request));
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
