import type { SearchSection } from "./extract";

/** 搜索索引里的一页（构建时生成，浏览器里下载一次） */
export interface SearchPage {
  href: string;
  title: string;
  group: string;
  sections: SearchSection[];
}

export interface SearchHit {
  href: string;
  title: string;
  /** 命中在哪个标题下；命中页首或标题本身时和 title 一样 */
  heading: string;
  /** 命中处前后的一段原文，match 是命中的那几个字在 snippet 里的位置 */
  snippet: string;
  match: [number, number] | null;
  score: number;
}

const SNIPPET_BEFORE = 24;
const SNIPPET_LENGTH = 80;

/**
 * 在文档里找关键词：不分大小写的子串匹配（中文没有空格分词，子串最直接；十几页的文档用不着倒排索引）。
 * 空格隔开的几个词都要出现在同一段里。页面标题命中最靠前，其次是小节标题，最后是正文；每段只出一条。
 */
export function searchDocs(pages: readonly SearchPage[], query: string, limit = 8): SearchHit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const page of pages) {
    for (const section of page.sections) {
      const heading = section.heading.toLowerCase();
      const text = section.text.toLowerCase();
      const title = page.title.toLowerCase();
      if (!terms.every((t) => heading.includes(t) || text.includes(t) || title.includes(t))) continue;
      const first = terms[0] as string;
      const score =
        terms.filter((t) => title.includes(t)).length * 100 +
        terms.filter((t) => heading.includes(t)).length * 10 +
        terms.filter((t) => text.includes(t)).length;
      const at = text.indexOf(first);
      const start = Math.max(0, at - SNIPPET_BEFORE);
      const snippet = (start > 0 ? "…" : "") + section.text.slice(start, start + SNIPPET_LENGTH);
      const offset = start > 0 ? 1 : 0;
      hits.push({
        href: section.id ? `${page.href}#${section.id}` : page.href,
        title: page.title,
        heading: section.heading,
        snippet,
        match: at >= 0 ? [at - start + offset, at - start + offset + first.length] : null,
        score,
      });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
