import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { clientIp, errorResponse } from "@/server/http";

const body = z.object({
  phone: z.string().min(5).max(20),
  purpose: z.enum(["register", "login", "change_phone", "reset_password"]),
});

/**
 * 发送手机验证码。接口层只做三件事：解析参数、取上下文、调用模块。
 * 人机验证（腾讯云验证码）在 M1 接入登录流程时加在这里。
 */
export async function POST(request: Request) {
  try {
    const input = body.parse(await request.json());
    const result = await container().identity.phoneVerification.sendCode(input.phone, input.purpose, {
      ip: clientIp(request),
    });
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
