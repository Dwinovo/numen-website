import { NextResponse } from "next/server";
import { container } from "@/server/container";
import { errorResponse } from "@/server/http";

/** 预览公开版本里的一个文件：GET ?path=references/a.md → { path, content } */
export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  try {
    const { versionId } = await params;
    const path = new URL(request.url).searchParams.get("path") ?? "";
    const file = path ? await container().catalog.file(versionId, path) : null;
    if (!file) return NextResponse.json({ error: { code: "not_found", message: "没有这个文件" } }, { status: 404 });
    // 版本内容不会变，但资源可能被下架，所以只缓存一小会儿
    return NextResponse.json(file, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (error) {
    return errorResponse(error);
  }
}
