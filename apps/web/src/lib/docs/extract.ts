import GithubSlugger from "github-slugger";
import type { Heading, Root, RootContent } from "mdast";
import { toString as mdastToString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

/** 右侧大纲里的一项：二、三级标题 */
export interface OutlineItem {
  depth: 2 | 3;
  text: string;
  /** 和页面上标题的 id 一致（rehype-slug 也用 github-slugger，按标题出现的顺序编号） */
  id: string;
}

/** 搜索用的一段：从一个标题到下一个同级或更高级的标题；页首（第一个二级标题之前）的那段 id 为空 */
export interface SearchSection {
  heading: string;
  id: string;
  text: string;
}

// 正文是 MDX：按 MDX 解析，组件标签不会被当成文字或 HTML，标题和页面上的一致
const parse = (markdown: string) => unified().use(remarkParse).use(remarkMdx).use(remarkGfm).parse(markdown) as Root;

/**
 * 从正文里一次取出大纲和搜索用的分段。标题 id 的算法和页面渲染时一样：每个标题（含一级）都按顺序过一遍 slugger，
 * 重名的标题才会编出和页面上相同的 -1、-2。
 */
export function extractDoc(markdown: string, title: string): { outline: OutlineItem[]; sections: SearchSection[] } {
  const slugger = new GithubSlugger();
  const outline: OutlineItem[] = [];
  const sections: SearchSection[] = [{ heading: title, id: "", text: "" }];
  const append = (node: RootContent) => {
    const section = sections[sections.length - 1] as SearchSection;
    const text = mdastToString(node).replace(/\s+/g, " ").trim();
    if (text) section.text = section.text ? `${section.text} ${text}` : text;
  };
  for (const node of parse(markdown).children) {
    if (node.type !== "heading") {
      append(node);
      continue;
    }
    const text = mdastToString(node as Heading);
    const id = slugger.slug(text);
    if (node.depth === 2 || node.depth === 3) {
      outline.push({ depth: node.depth, text, id });
      sections.push({ heading: text, id, text: "" });
    }
  }
  return { outline, sections };
}
