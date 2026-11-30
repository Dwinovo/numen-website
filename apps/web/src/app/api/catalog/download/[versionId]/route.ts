import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { container } from "@/server/container";
import { errorResponse, requestClient } from "@/server/http";

/**
 * 下载某个公开版本的压缩包。经过这里是为了计数（同一访客一天只算一次），
 * 有 CDN 地址就跳过去，开发时没有就直接把文件发回去。
 */
export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  try {
    const { versionId } = await params;
    // 只存 IP 的摘要，24 小时后过期
    const fingerprint = createHash("sha256")
      .update(requestClient(request).ip ?? "unknown")
      .digest("hex")
      .slice(0, 24);
    const target = await container().catalog.download(versionId, fingerprint);
    if (!target) return NextResponse.json({ error: { code: "not_found", message: "没有这个版本" } }, { status: 404 });
    if (target.type === "redirect") return NextResponse.redirect(target.url, 302);
    return new Response(Buffer.from(target.body), {
      headers: {
        "Content-Type": target.contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(target.fileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
