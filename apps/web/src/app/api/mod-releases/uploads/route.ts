import { z } from "zod";
import { container } from "@/server/container";
import { ciEndpoint } from "@/server/http";
import { assertCallerMayPublish } from "@/server/release-api";

const body = z.object({ mc: z.string().max(16), loaders: z.array(z.string().max(32)).max(8) });

/** 发版第一步：给这个 MC 版本的几个加载器各签发一个直传地址（1 小时内有效） */
export const POST = ciEndpoint(async ({ request, caller }) => {
  const input = body.parse(await request.json());
  assertCallerMayPublish(caller, { mc: input.mc });
  return { uploads: container().releases.createUploads(input) };
});
