import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { assertSameOrigin, errorResponse, requestClient } from "@/server/http";

const body = z.object({
  phone: z.string().min(5).max(20),
  purpose: z.enum(["register", "change_phone"]),
  /** 人机验证凭证：浏览器按服务端给的挑战做完验证后带上，内容由服务商决定 */
  human: z.record(z.string(), z.string().max(8192)).optional(),
});

/**
 * 发送手机验证码（注册、换绑手机号）。接口层只做三件事：解析参数、取上下文、调用模块。
 * 各用途的前置条件、人机验证、限频都在模块里：没带人机验证凭证会返回 identity.human_check_required 和挑战，
 * 浏览器做完验证再重试。
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = body.parse(await request.json());
    const { identity } = container();
    const result = await identity.accounts.requestPhoneCode(
      { phone: input.phone, purpose: input.purpose },
      {
        client: requestClient(request),
        viewer: await identity.accounts.viewer(request.headers),
        proof: input.human,
      },
    );
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
