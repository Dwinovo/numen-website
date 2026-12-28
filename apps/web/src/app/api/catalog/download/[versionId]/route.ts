import { container } from "@/server/container";
import { downloadResponse, errorResponse, visitorFingerprint } from "@/server/http";

/** 下载某个公开版本的压缩包。经过这里是为了计数（同一访客一天只算一次） */
export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  try {
    const { versionId } = await params;
    return downloadResponse(await container().catalog.download(versionId, visitorFingerprint(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
