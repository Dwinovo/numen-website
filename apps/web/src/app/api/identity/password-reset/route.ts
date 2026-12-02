import { CONTACT_CHANNELS } from "@numen/identity";
import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, requestClient } from "@/server/http";

const body = z.object({
  channel: z.enum(CONTACT_CHANNELS),
  target: z.string().min(3).max(254),
  code: z.string().regex(/^\d{6}$/),
  newPassword: z.string().min(8).max(72),
});

/** 找回密码：验证码先经 /api/identity/codes（purpose: reset_password）发到手机号或邮箱。重设后所有会话失效，要重新登录 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    await container().identity.accounts.resetPassword(input, { client: requestClient(request) });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
