import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({
  target: z.object({ type: z.string().min(1).max(32), id: z.string().max(64) }),
  reason: z.string().min(1).max(32),
  detail: z.string().max(1000).default(""),
});

/** 举报一条内容 */
export const POST = mutation(async ({ request, actor }) => {
  await container().moderation.reports.create(body.parse(await request.json()), actor);
});
