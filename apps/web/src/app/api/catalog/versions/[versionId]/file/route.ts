import { NextResponse } from "next/server";
import { privateResponse, websiteViewer } from "@/server/community";
import { container } from "@/server/container";
import { errorResponse } from "@/server/http";

/** 预览公开版本里的一个文件：GET ?path=references/a.md → { path, content } */
export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  try {
    await websiteViewer(request);
    const { versionId } = await params;
    const path = new URL(request.url).searchParams.get("path") ?? "";
    const file = path ? await container().catalog.file(versionId, path) : null;
    if (!file)
      return privateResponse(
        NextResponse.json({ error: { code: "not_found", message: "没有这个文件" } }, { status: 404 }),
      );
    return privateResponse(NextResponse.json(file));
  } catch (error) {
    return privateResponse(errorResponse(error));
  }
}
