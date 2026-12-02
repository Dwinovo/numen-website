import { container } from "@/server/container";
import { llmsFullTxt } from "@/server/docs";
import { textResponse } from "@/server/http";

/** 给 AI 读的文档全文（llmstxt.org）。和 llms.txt 一样在运行时生成（要用 SITE_URL） */
export async function GET() {
  return textResponse(await llmsFullTxt(container().env.SITE_URL));
}
