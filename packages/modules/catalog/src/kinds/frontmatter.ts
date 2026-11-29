/**
 * 解析 Markdown 开头的 `---` 元信息块，语法和模组的 SkillMarkdown 一致：只有单行的 `键: 值`，
 * 值两边的引号去掉。模组对格式错误是宽容的（跳过），站点这边更严格：发布时就把问题指出来，
 * 免得作者以为写进去了、游戏里却读不到。
 */
export type Frontmatter = { ok: true; fields: Map<string, string>; body: string } | { ok: false; problem: string };

const DELIMITER = "---";

export function parseFrontmatter(text: string): Frontmatter {
  const lines = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
  if (lines[0]?.trim() !== DELIMITER) return { ok: false, problem: "开头缺少 --- 元信息块" };

  const close = lines.findIndex((line, i) => i > 0 && line.trim() === DELIMITER);
  if (close === -1) return { ok: false, problem: "元信息块没有用 --- 结束" };

  const fields = new Map<string, string>();
  for (let i = 1; i < close; i++) {
    const line = lines[i]!;
    if (line.trim() === "") continue;
    const match = /^\s*([A-Za-z0-9_-]+)\s*:(.*)$/.exec(line);
    if (!match) return { ok: false, problem: `元信息第 ${i} 行不是「键: 值」格式（只支持单行）` };
    const key = match[1]!;
    if (fields.has(key)) return { ok: false, problem: `元信息里 ${key} 出现了两次` };
    fields.set(key, unquote(match[2]!.trim()));
  }
  return { ok: true, fields, body: lines.slice(close + 1).join("\n") };
}

function unquote(value: string): string {
  const q = value[0];
  if ((q === '"' || q === "'") && value.length >= 2 && value.endsWith(q)) return value.slice(1, -1);
  return value;
}
