import { container } from "@/server/container";
import { mutation } from "@/server/http";

/** 作者撤回自己还在审核的版本 */
export const POST = mutation<{ versionId: string }>(async ({ params, actor }) => {
  await container().publishing.withdraw(params.versionId, actor);
});
