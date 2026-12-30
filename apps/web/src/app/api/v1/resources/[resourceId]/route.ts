import { endpoint, resourceDetail } from "@/server/v1";
export const GET = endpoint<{ resourceId: string }>((_, { resourceId }) => resourceDetail(resourceId));
