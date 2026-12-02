# 0002 文档正文改用 MDX，用 MDX 官方编译器在服务端编译

- 状态：已接受，已落地
- 日期：2026-12-02（用户拍板：为以后在文档里放组件考虑）
- 修订：[0001](0001-docs-in-site.md)（正文格式和站点文档的渲染；放在哪、导航怎么生成、搜索、llms.txt 不变）

## 背景

0001 把文档迁进本站时用的是普通 Markdown，理由之一是正文用不到组件。用户随后提出以后要在文档里放组件（先是 QQ 群、Discord、X 这类带图标、点了跳转的链接），并决定为以后考虑直接用 MDX。

比较过的做法：

- **普通 Markdown + 登记过的自定义标签**（如 `<community-links>`）：不用改格式，但组件只能用登记过的、属性只能是字符串。
- **MDX**：Markdown 里直接写 React 组件、传任意属性。React 文档框架（Next.js 官方文档、Docusaurus、Nextra、Fumadocs）的主流写法。正文会被编译成代码执行，只能用于我们自己写的内容。
- 用 MDX 时编译的方式：Next.js 官方的 `@next/mdx` 把 `.mdx` 当模块导入，插件要在 `next.config` 里配，Turbopack 下只能写插件的包名、不能带函数参数（我们的提示块标题要按语言传文字）；`next-mdx-remote` 一类是第三方封装；MDX 官方编译器 `@mdx-js/mdx` 的 `evaluate` 在服务端组件里直接编译字符串，插件和参数照常传，接得上 0001 的读取、链接检查、大纲和搜索。

## 决定

- **正文文件改成 `.mdx`**（`apps/web/content/docs/<zh|en>/**/*.mdx`）。迁移时只改了表格里的 6 处 `<br>`（MDX 里要写成 `<br />`），其余正文原样能编译。
- **站点文档用 `@mdx-js/mdx` 的 `evaluate` 在服务端编译**（`components/markdown/DocMdx.tsx`），页面照样全部在构建时生成。remark / rehype 插件和之前一样（GFM、提示块、标题 id 和锚点、Shiki 构建时高亮、提示块标题按语言），不再需要 `rehype-raw`（HTML 在 MDX 里就是 JSX）。
- **正文能用的组件集中登记**在 `components/docs/doc-components.tsx`：登记一次，所有文档页都能写 `<名字 />`；组件要的数据（链接、群号）从站点配置取，不写进正文。正文用了没登记的组件会报错，测试逐页编译并渲染一遍，构建前就能发现。
- **用户上传的说明文档不变**：仍是普通 Markdown，用 react-markdown 渲染、不渲染 HTML。两边共用语法插件、表格、排版样式和提示块标题这一层（`components/markdown/shared.tsx`），各自只管能不能执行内容。
- 取大纲和搜索分段时按 MDX 解析（`remark-mdx`），组件标签不会被当成文字。

## 后果

- 文档里可以直接放组件；写错 JSX（括号没闭合、`{` 没转义）会让测试和构建失败，写文档时要注意 MDX 的写法比 Markdown 严格（`<`、`{` 要转义或放进代码里，不能用 HTML 注释）。
- 在 GitHub 上看 `.mdx` 源文件，组件部分显示成标签原文。
- `llms-full.txt` 里是 MDX 原文，组件标签会原样出现。
- 新依赖 `@mdx-js/mdx`、`remark-mdx`、`@types/mdx`；去掉 `rehype-raw`。
