import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({
  target: z.object({ type: z.string().min(1).max(32), id: z.string().max(64) }),
  action: z.enum(["takedown", "restore"]),
  reason: z.string().max(1000),
});

/** 下架或恢复任意一种内容（资源、评论……） */
export const POST = mutation(async ({ request, actor }) => {
  const { target, action, reason } = body.parse(await request.json());
  const { sanctions } = container().moderation;
  await (action === "takedown"
    ? sanctions.takeDown({ target, reason }, actor)
    : sanctions.restore({ target, reason }, actor));
});
