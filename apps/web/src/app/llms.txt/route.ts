import { container } from "@/server/container";
import { llmsTxt } from "@/server/docs";
import { textResponse } from "@/server/http";

/** 给 AI 读的文档目录（llmstxt.org）。地址要写成完整网址，站点地址来自运行时配置 SITE_URL，所以不在构建时生成 */
export async function GET() {
  return textResponse(await llmsTxt(container().env.SITE_URL));
}
