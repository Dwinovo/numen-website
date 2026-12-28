import { container } from "@/server/container";
import { downloadResponse, errorResponse, visitorFingerprint } from "@/server/http";

/** 下载模组 jar。经过这里是为了计数（同一访客一天内同一个文件只算一次），再跳到 CDN 上的文件 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const key = (await params).key.join("/");
    return downloadResponse(await container().releases.download(key, visitorFingerprint(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
