# 言出法随文档的正文

站内 `/docs/…`（中文，`zh/`）和 `/en/docs/…`（英文，`en/`）的源文件，格式是 MDX（Markdown 里可以写组件）。两种语言的目录结构一一对应。

- **加一页**：在 `zh/`、`en/` 的对应位置各放一个 `.mdx`，开头写 YAML 头的 `title`（目录和页面标题都用它）和 `description`；再把路径加进 `apps/web/src/lib/docs/config.ts` 的 `DOC_STRUCTURE`。
- **链接**：站内页面写相对源文件的路径（`./skills`、`../deep-dive/what-it-is`、`./persona#语音`），和在 GitHub 上看源文件时一样；写错了测试会失败。
- **配图**：放在 `apps/web/public/docs/images/`，正文里写 `/docs/images/xxx.svg`；英文版的示意图用 `xxx.en.svg`。
- **提示块**：用 GitHub 的写法 `> [!NOTE]`、`> [!WARNING]` 等。
- **组件**：先在 `apps/web/src/components/docs/doc-components.tsx` 登记，正文里直接写 `<名字 />`；没登记的组件测试会失败。
- **MDX 比 Markdown 严格**：`<br>` 要写成 `<br />`；正文里的 `<`、`{` 会被当成标签和表达式，要放进代码（`` ` ``）里或转义；不能用 HTML 注释。
- 为什么这样组织、怎么渲染，见 `docs/adr/site/0001-docs-in-site.md`、`0002-docs-in-mdx.md`。

文档内容按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权（站点代码是 AGPL-3.0）。
