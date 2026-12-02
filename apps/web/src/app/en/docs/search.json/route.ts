import { searchIndex } from "@/server/docs";

/** 文档搜索索引（en）：构建时生成成静态文件 */
export const dynamic = "force-static";

export async function GET() {
  return Response.json(await searchIndex("en"));
}
