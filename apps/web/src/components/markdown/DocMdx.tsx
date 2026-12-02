import { evaluate } from "@mdx-js/mdx";
import rehypeShiki from "@shikijs/rehype";
import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import * as runtime from "react/jsx-runtime";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSlug from "rehype-slug";
import type { PluggableList } from "unified";
import styles from "./markdown.module.css";
import { type AlertLabels, isExternal, rehypeAlertLabels, remarkPlugins, Table } from "./shared";

interface Props {
  /** MDX 正文（已去掉 YAML 头） */
  text: string;
  /** 正文里的链接换成站内地址（相对链接相对源文件，见 resolveDocLink）；写错的链接让它抛错，构建时就能发现 */
  resolveLink: (href: string) => string;
  alerts: AlertLabels;
  /** 正文里能用的组件（<CommunityLinks /> 这种），没登记的组件编译时报错 */
  components?: MDXComponents;
}

/**
 * 渲染站点自己的文档（MDX：Markdown 里可以直接写 React 组件；内容在仓库里、经过评审，可以信任）。
 * 用 MDX 官方的编译器在服务端编译，和用户内容的 Markdown 共用语法（GFM、提示块）和表格；
 * 标题带 id 和悬停时出现的 # 锚点；代码块在构建时用 Shiki 上色（浅色、深色两套颜色写进页面，浏览器里不跑高亮）。
 * 用户上传的 Markdown 不能走这里（MDX 会被编译成代码执行），那边用 Markdown 组件。
 */
export async function DocMdx({ text, resolveLink, alerts, components }: Props) {
  const rehypePlugins: PluggableList = [
    rehypeSlug,
    [
      rehypeAutolinkHeadings,
      {
        // 一级标题就是页面标题，不加锚点
        test: ["h2", "h3", "h4"],
        behavior: "append",
        properties: { className: [styles.anchor], ariaHidden: "true", tabIndex: -1 },
        content: { type: "text", value: "#" },
      },
    ],
    [
      rehypeShiki,
      {
        themes: { light: "github-light", dark: "github-dark" },
        defaultColor: false,
        // 文档里写的是 ```gradle，Shiki 里 Gradle 脚本的语法叫 groovy
        langAlias: { gradle: "groovy" },
        fallbackLanguage: "text",
        // 没写语言的代码块也走 Shiki（当纯文本），所有代码块样式一致
        defaultLanguage: "text",
      },
    ],
    [rehypeAlertLabels, alerts],
  ];
  const { default: Content } = await evaluate(text, { ...runtime, remarkPlugins, rehypePlugins });

  const base: MDXComponents = {
    a: ({ href, children, ...rest }) => {
      if (!href) return <a {...rest}>{children}</a>;
      if (isExternal(href)) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      }
      // 本页锚点（含标题旁 rehype-autolink-headings 生成的 #，带 aria-hidden 等属性）：
      // 解析时把中文锚点编成了 %XX，标题的 id 是原文，换回原文
      if (href.startsWith("#")) {
        return (
          <a {...rest} href={decodeURIComponent(href)}>
            {children}
          </a>
        );
      }
      return <Link href={resolveLink(href)}>{children}</Link>;
    },
    // 文档配图都在站内（public/docs/images），图的尺寸不一，按原图比例缩到正文宽度
    // biome-ignore lint/performance/noImgElement: 正文里的图没有固定尺寸，也不需要 next/image 的裁剪和格式转换
    img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" />,
    table: Table,
  };

  return (
    <div className={styles.prose}>
      <Content components={{ ...base, ...components }} />
    </div>
  );
}
