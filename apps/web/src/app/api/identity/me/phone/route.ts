import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({
  password: z.string().min(1).max(200),
  phone: z.string().min(5).max(20),
  code: z.string().regex(/^\d{6}$/),
});

/** 换绑手机号：当前密码 + 新号码收到的验证码 */
export const POST = mutation(async ({ request, actor }) => {
  const input = body.parse(await request.json());
  return container().identity.accounts.changePhone(input, { headers: request.headers }, actor);
});
