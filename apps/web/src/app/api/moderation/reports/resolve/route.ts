import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({
  target: z.object({ type: z.string().min(1).max(32), id: z.string().max(64) }),
  uphold: z.boolean(),
  note: z.string().max(1000).default(""),
});

/** 处理一条内容的全部待处理举报：成立（下架）或驳回 */
export const POST = mutation(async ({ request, actor }) => {
  await container().moderation.reports.resolve(body.parse(await request.json()), actor);
});
