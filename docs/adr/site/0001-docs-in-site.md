# 0001 文档迁进本站：仓库里的 Markdown，和用户内容共用一套渲染，不用 Fumadocs

- 状态：已接受，已落地；正文格式和渲染被 [0002](0002-docs-in-mdx.md) 修订（改用 MDX）
- 日期：2026-12-02（用户拍板迁移和方案；框架的取舍见下）
- 修订：设计稿技术选型表里「文档：Fumadocs（MDX）」（12-01 之前定的）
- 另见：`docs/设计-v0.2.md` 第三节；源仓库 `Dwinovo/dwinovo-sites` 的 `apps/numen`（VitePress 1.6，迁移时的版本 1d8ebb6）

## 背景

Numen 的文档原来是独立站点 `numen.dwinovo.cn`，用 VitePress 写在 `dwinovo-sites` 仓库里，本站页头的「文档」是跳过去的外链。要把文档搬进本站，不再跳转。

原文档的情况：中英两种语言各 13 页（简介 6、开发者 4、深入其中 3），27 张配图；正文是普通 Markdown（YAML 头的 title / description、表格、代码块、图片、相对链接），VitePress 专有的写法只有两处 `::: warning`，表格里有几处 `<br>`。功能上有左侧目录、本页大纲、站内搜索、给 AI 读的 `llms.txt` / `llms-full.txt`。

本站已经有一套 Markdown 渲染（react-markdown + remark-gfm），用在资源的说明文档和文件预览上。

比较过的做法：

- **Fumadocs**（设计稿原来定的）：Next.js 上主流的文档框架，目录、大纲、搜索、多语言都现成。但正文要编译成 MDX（fumadocs-mdx），站里就会有两套 Markdown 处理（文档一套、用户内容一套）；界面是它自己的一套设计和 Tailwind 预设，要和本站的页头、配色、组件对齐，基本等于把它的 UI 重写一遍；我们的正文用不到 MDX 组件。
- **保留 VitePress，本站反向代理过去**：最省事，但还是两个站、两套样式和部署，等于没迁。
- **正文放进本仓库，用本站已有的 Markdown 渲染扩展出站点文档的规则**：一套语法、一套样式；目录、大纲、搜索自己写，十几页的规模代码量不大。

## 决定

- **正文和配图放进本仓库**：`apps/web/content/docs/<zh|en>/`，目录结构和原来一样；配图在 `apps/web/public/docs/images/`（只搬正文引用到的）。以后改文档就改这里，`dwinovo-sites/apps/numen` 不再维护。
- **迁移时一次性改了源文件**：配图地址 `/images/…` 改成 `/docs/images/…`；两处 `::: warning 标题` 改成 GitHub 的标准写法 `> [!WARNING]`（标题加粗放第一行），在 GitHub 上看源文件也能正常显示，渲染时不用为 VitePress 写兼容代码。原来只负责跳转的 `index.md`、`guide.md` 没搬。
- **一份配置生成所有导航**：`apps/web/src/lib/docs/config.ts` 只写页面顺序、分组名和界面文字；页面标题取各页 YAML 头的 title。左侧目录、上一页/下一页、搜索索引、`llms.txt`、语言切换都从它生成。
- **两种 Markdown 共用一个底**（`components/markdown/`）：语法（GFM、`> [!NOTE]` 提示块）、表格、排版样式、YAML 头的切分只有一份。差别按内容可不可信分开：用户内容（`Markdown`）不渲染 HTML、不加载外站图片、相对链接显示成普通文字；站点文档（`DocMarkdown`）允许 HTML 和站内图片，标题带 id 和锚点，代码块在构建时用 Shiki 上色（浅色、深色两套颜色写进页面）。
- **相对链接相对源文件**：`./skills`、`../deep-dive/what-it-is` 按源文件所在目录解析成站内地址，和 VitePress、GitHub 的意思一样；指向不存在的页面就报错。单元测试逐页检查链接和锚点，写错的链接在测试和构建时就能发现。
- **地址**：中文 `/docs/…`，英文 `/en/docs/…`，`/docs` 跳到第一页。全部页面在构建时生成，交给 CDN 缓存。
- **搜索在浏览器里做**：构建时每种语言生成一个静态的 `search.json`（每页按二、三级标题分段），第一次聚焦搜索框时下载，子串匹配（中文不用分词）。
- **`llms.txt`、`llms-full.txt`** 以英文文档为准，在运行时生成（链接要写完整网址，站点地址取运行时配置 `SITE_URL`，不在代码里另写一份）。

## 后果

- 文档和站点同一套样式、同一个部署；编辑文档走本仓库的 PR，页面底部有「在 GitHub 上编辑此页」。
- 目录、大纲、搜索是自己的代码（`lib/docs/` 和 `components/docs/`，大约 600 行），要自己维护；文档长到几百页、需要分词和模糊搜索时，再考虑换 Fumadocs 或专门的搜索。
- 旧域名 `numen.dwinovo.cn` 暂时不动（用户决定），那边的内容停在迁移时的版本，和本站会逐渐不一致；之后在旧域名上配 301 跳到本站对应地址，再删掉 `dwinovo-sites/apps/numen`。
- 新依赖：`@shikijs/rehype`、`shiki`、`rehype-raw`、`rehype-slug`、`rehype-autolink-headings`、`remark-github-blockquote-alert`、`yaml`、`github-slugger`，以及取大纲用的 `unified`、`remark-parse`、`mdast-util-to-string`、`unist-util-visit`。
