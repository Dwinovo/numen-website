import { NextResponse } from "next/server";
import { container } from "@/server/container";
import { errorResponse } from "@/server/http";

/** 模组 jar 的下载，只在没有 CDN 地址时用（本地开发）；线上下载页直接链到 static.numenai.cn */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const file = await container().releases.file((await params).key.join("/"));
    if (!file) return NextResponse.json({ error: { code: "not_found", message: "没有这个文件" } }, { status: 404 });
    return new Response(Buffer.from(file.body), {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
