import { z } from "zod";
import { container } from "@/server/container";
import { jsonWithCookies, mutation } from "@/server/http";

const body = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(8).max(72) });

/** 改密码。其他设备上的登录全部失效，本设备换成新的登录 Cookie */
export const POST = mutation(async ({ request, actor }) => {
  const input = body.parse(await request.json());
  const { headers } = await container().identity.accounts.changePassword(input, { headers: request.headers }, actor);
  return jsonWithCookies({ ok: true }, headers);
});
