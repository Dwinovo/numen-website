import type { Element, Root } from "hast";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkAlert } from "remark-github-blockquote-alert";
import { visit } from "unist-util-visit";
import styles from "./markdown.module.css";

/**
 * 两种 Markdown（用户上传的说明文档、站点文档）共用的部分：GitHub 风格的语法（表格、任务列表、> [!NOTE] 提示块）、
 * 表格外面套一层可以横向滚动的框、提示块的标题文字。各自的差别（能不能用 HTML、链接和图片怎么处理）在各自的组件里。
 */
export const remarkPlugins = [remarkGfm, remarkAlert];

export const isExternal = (href: string | undefined) => !!href && /^(https?:|mailto:)/i.test(href);

export const Table: NonNullable<Components["table"]> = ({ children }) => (
  <div className={styles.tableWrap}>
    <table>{children}</table>
  </div>
);

/** 提示块（> [!WARNING] 这种）的标题，按页面语言显示 */
export type AlertLabels = Record<"note" | "tip" | "important" | "warning" | "caution", string>;

export const ALERT_LABELS_ZH: AlertLabels = {
  note: "说明",
  tip: "提示",
  important: "重要",
  warning: "注意",
  caution: "警告",
};

/**
 * remark-github-blockquote-alert 生成的标题是英文（Note、Warning……）。这一步把标题里的文字换成 labels 里的，
 * 图标保留。按 class 认：外层 markdown-alert-<类型>，标题 markdown-alert-title。
 */
export function rehypeAlertLabels(labels: AlertLabels) {
  // className 在 react-markdown 里是数组，经 MDX 编译时是空格隔开的字符串，两种都认
  const classesOf = (node: Element): string[] => {
    const c: unknown = node.properties?.className;
    return Array.isArray(c) ? c.map(String) : typeof c === "string" ? c.split(/\s+/) : [];
  };
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      const classes = classesOf(node);
      if (!classes.includes("markdown-alert")) return;
      const type = classes.find((c) => c.startsWith("markdown-alert-"))?.slice("markdown-alert-".length) as
        | keyof AlertLabels
        | undefined;
      const title = node.children.find(
        (c): c is Element => c.type === "element" && classesOf(c).includes("markdown-alert-title"),
      );
      if (!type || !title || !(type in labels)) return;
      title.children = [...title.children.filter((c) => c.type === "element"), { type: "text", value: labels[type] }];
    });
  };
}
