/** 文案里用 [方括号] 标出的词要高亮：切成普通文字和高亮词交替的片段 */
export interface Segment {
  text: string;
  keyword: boolean;
}

export function segmentsOf(text: string): Segment[] {
  return text
    .split(/\[([^\]]+)\]/)
    .map((part, i) => ({ text: part, keyword: i % 2 === 1 }))
    .filter((seg) => seg.text !== "");
}
