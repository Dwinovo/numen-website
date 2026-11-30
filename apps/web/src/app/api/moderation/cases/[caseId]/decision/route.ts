import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({ approve: z.boolean(), reason: z.string().max(1000).default("") });

/** 人工审核：通过或拒绝 */
export const POST = mutation<{ caseId: string }>(async ({ request, params, actor }) => {
  const input = body.parse(await request.json());
  await container().moderation.review.decide({ caseId: params.caseId, ...input }, actor);
});
