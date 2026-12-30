import { communityDownload } from "@/server/community";
import { endpoint } from "@/server/v1";
export const GET = endpoint<{ resourceId: string; versionId: string }>((request, { resourceId, versionId }) =>
  communityDownload(request, versionId, resourceId),
);
