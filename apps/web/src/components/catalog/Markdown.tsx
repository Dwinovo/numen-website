import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./catalog.module.css";
import { stripFrontmatter } from "./format";

const isExternal = (href: string | undefined) => !!href && /^(https?:|mailto:)/i.test(href);

// 内容来自用户上传：不渲染 HTML；外链新窗口打开且不传权重；
// 包内的相对链接在这个页面上没有对应地址，显示成普通文字，免得点进 404
const components: Components = {
  a: ({ href, children }) =>
    isExternal(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    ) : (
      <span className={styles.deadLink}>{children}</span>
    ),
  // 不加载外站图片（会泄露访客信息），只留一个链接
  img: ({ src, alt }) =>
    typeof src === "string" && isExternal(src) ? (
      <a href={src} target="_blank" rel="noopener noreferrer nofollow">
        [图片{alt ? `：${alt}` : ""}]
      </a>
    ) : (
      <span className={styles.deadLink}>[图片{alt ? `：${alt}` : ""}]</span>
    ),
  table: ({ children }) => (
    <div className={styles.tableWrap}>
      <table>{children}</table>
    </div>
  ),
};

/** 渲染资源里的 Markdown 文档。服务端和浏览器都能用（文件预览在浏览器里渲染）。 */
export function Markdown({ text }: { text: string }) {
  return (
    <div className={styles.prose}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={components}>
        {stripFrontmatter(text)}
      </ReactMarkdown>
    </div>
  );
}
