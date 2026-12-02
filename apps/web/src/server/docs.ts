import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { parse as parseYaml } from "yaml";
import { splitFrontmatter } from "@/components/markdown/frontmatter";
import { DOC_LOCALES, type DocLocale, LLMS } from "@/lib/docs/config";
import { extractDoc, type OutlineItem, type SearchSection } from "@/lib/docs/extract";
import { DOC_PAGES, type DocPage, docHref } from "@/lib/docs/pages";
import type { SearchPage } from "@/lib/docs/search";

/** 文档正文的目录（next build、next start 和 standalone 的 server.js 都以 apps/web 为工作目录） */
const CONTENT_ROOT = path.join(process.cwd(), "content", "docs");

export interface LoadedDoc {
  locale: DocLocale;
  page: DocPage;
  href: string;
  title: string;
  description: string;
  /** 去掉 YAML 头的正文 */
  body: string;
  outline: OutlineItem[];
  sections: SearchSection[];
}

/** 读一页：YAML 头里必须有 title（目录、页面标题、搜索都用它），缺了就让构建失败 */
export const loadDoc = cache(async (locale: DocLocale, page: DocPage): Promise<LoadedDoc> => {
  const file = path.join(CONTENT_ROOT, locale, page.file);
  const { yaml, body } = splitFrontmatter(await readFile(file, "utf8"));
  const meta = (yaml ? parseYaml(yaml) : {}) as { title?: unknown; description?: unknown };
  if (typeof meta.title !== "string" || !meta.title)
    throw new Error(`文档 ${locale}/${page.file} 的 YAML 头缺少 title`);
  const title = meta.title;
  return {
    locale,
    page,
    href: docHref(locale, page),
    title,
    description: typeof meta.description === "string" ? meta.description : "",
    body,
    ...extractDoc(body, title),
  };
});

export const loadAllDocs = cache((locale: DocLocale) => Promise.all(DOC_PAGES.map((p) => loadDoc(locale, p))));

/** 浏览器里搜索用的索引：每页按标题分段 */
export async function searchIndex(locale: DocLocale): Promise<SearchPage[]> {
  const docs = await loadAllDocs(locale);
  return docs.map((d) => ({
    href: d.href,
    title: d.title,
    group: DOC_LOCALES[locale].groups[d.page.group] ?? d.page.group,
    sections: d.sections,
  }));
}

/** llms.txt：按目录分组列出每页（标题、地址、简介）。origin 是站点地址，如 https://numenai.cn */
export async function llmsTxt(origin: string): Promise<string> {
  const docs = await loadAllDocs(LLMS.locale);
  const groups = DOC_LOCALES[LLMS.locale].groups;
  const lines = [`# ${LLMS.title}`, "", `> ${LLMS.description}`, ""];
  let group = "";
  for (const d of docs) {
    if (d.page.group !== group) {
      group = d.page.group;
      if (lines.at(-1) !== "") lines.push("");
      lines.push(`## ${groups[group] ?? group}`, "");
    }
    lines.push(`- [${d.title}](${origin}${d.href})${d.description ? `: ${d.description}` : ""}`);
  }
  return `${lines.join("\n")}\n`;
}

/** llms-full.txt：全部正文连在一起，每页前面注明来源地址 */
export async function llmsFullTxt(origin: string): Promise<string> {
  const docs = await loadAllDocs(LLMS.locale);
  const parts = docs.map((d) => `---\nurl: ${origin}${d.href}\n---\n\n${d.body.trim()}\n`);
  return `# ${LLMS.title}\n\n> ${LLMS.description}\n\n${parts.join("\n")}`;
}
