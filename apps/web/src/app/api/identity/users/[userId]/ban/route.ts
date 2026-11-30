import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({ banned: z.boolean(), reason: z.string().max(1000).default("") });

/** 封禁或解封用户 */
export const POST = mutation<{ userId: string }>(async ({ request, params, actor }) => {
  const { banned, reason } = body.parse(await request.json());
  const { accounts } = container().identity;
  await (banned
    ? accounts.ban({ userId: params.userId, reason }, actor)
    : accounts.unban({ userId: params.userId }, actor));
});
