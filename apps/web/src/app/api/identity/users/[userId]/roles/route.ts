import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({ roleKey: z.string().min(1).max(64), granted: z.boolean() });

/** 授予或撤销角色 */
export const POST = mutation<{ userId: string }>(async ({ request, params, actor }) => {
  const { roleKey, granted } = body.parse(await request.json());
  const { authorization } = container().identity;
  const input = { userId: params.userId, roleKey };
  await (granted ? authorization.grantRole(input, actor) : authorization.revokeRole(input, actor));
});
