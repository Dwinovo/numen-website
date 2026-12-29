import { CHANNELS } from "@numen/releases";
import { NextResponse } from "next/server";
import { z } from "zod";
import { container } from "@/server/container";
import { ciEndpoint } from "@/server/http";
import { assertCallerMayPublish } from "@/server/release-api";

const body = z.object({
  mc: z.string().max(16),
  version: z.string().max(32),
  channel: z.enum(CHANNELS),
  commit: z.string().max(40),
  changelog: z.string().max(20_000),
  files: z.array(z.object({ loader: z.string().max(32), uploadId: z.string().max(64) })).max(8),
});

/**
 * 发版第二步：登记这次发版或实时构建（文件已经直传上来）。201 是新发布，200 是 jar 和提交都和已有的一样
 * （重跑；更新日志不同就照新的更正），409 是这个版本的 jar 或提交不一样，或者已撤回。
 * 实时构建的 channel 是 dev，version 照旧只传数字，完整版本号由提交号拼出来（ADR releases 0004）
 */
export const POST = ciEndpoint(async ({ request, caller, actor }) => {
  const input = body.parse(await request.json());
  assertCallerMayPublish(caller, input);
  const { created, release } = await container().releases.publish({ ...input, source: caller.run }, actor);
  return NextResponse.json(
    { release },
    { status: created ? 201 : 200, headers: { "Cache-Control": "private, no-store" } },
  );
});
