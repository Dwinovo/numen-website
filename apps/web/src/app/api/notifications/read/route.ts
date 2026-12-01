import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({ ids: z.array(z.string().max(64)).max(100).optional() });

/** 把自己的通知标为已读：给了 ids 只标这些，没给就全部标 */
export const POST = mutation(async ({ request, viewer }) => {
  const { ids } = body.parse(await request.json().catch(() => ({})));
  await container().notification.inbox.markRead(viewer.userId, ids);
});
