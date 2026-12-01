import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({ displayName: z.string().max(200), bio: z.string().max(2000) });

/** 改自己的显示名和简介 */
export const POST = mutation(async ({ request, actor }) => {
  const input = body.parse(await request.json());
  await container().identity.accounts.updateProfile(input, actor);
});
