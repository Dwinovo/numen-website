import { communityDownload, privateResponse } from "@/server/community";
import { errorResponse } from "@/server/http";

export async function GET(request: Request, { params }: { params: Promise<{ versionId: string }> }) {
  try {
    return privateResponse(await communityDownload(request, (await params).versionId));
  } catch (error) {
    return privateResponse(errorResponse(error));
  }
}
