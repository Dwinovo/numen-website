import { NextResponse } from "next/server";
import { container } from "@/server/container";

export const dynamic = "force-dynamic";

/** 健康检查：容器编排和监控用。逐项检查依赖，不暴露细节。 */
export async function GET() {
  const { database, redis } = container();
  const checks = await Promise.allSettled([database.ping(), redis.ping()]);
  const [db, cache] = checks.map((c) => (c.status === "fulfilled" ? "ok" : "down"));
  const ok = db === "ok" && cache === "ok";
  return NextResponse.json({ status: ok ? "ok" : "degraded", db, redis: cache }, { status: ok ? 200 : 503 });
}
