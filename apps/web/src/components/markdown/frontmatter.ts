/** Markdown 开头的 YAML 头：第一行 ---，到下一个 --- 为止 */
const FRONTMATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** 把 YAML 头（原文，不解析）和正文分开；没有头时 yaml 是空串 */
export function splitFrontmatter(text: string): { yaml: string; body: string } {
  const m = FRONTMATTER.exec(text);
  return m ? { yaml: m[1] ?? "", body: text.slice(m[0].length) } : { yaml: "", body: text };
}

/** 只要正文（渲染时 YAML 头不显示） */
export const stripFrontmatter = (text: string) => splitFrontmatter(text).body;
