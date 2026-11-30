import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({ action: z.enum(["takedown", "restore"]), reason: z.string().max(1000) });

/** 下架或恢复一个资源 */
export const POST = mutation<{ resourceId: string }>(async ({ request, params, actor }) => {
  const { action, reason } = body.parse(await request.json());
  const { moderation } = container();
  const input = { resourceId: params.resourceId, reason };
  await (action === "takedown" ? moderation.takeDown(input, actor) : moderation.restore(input, actor));
});
