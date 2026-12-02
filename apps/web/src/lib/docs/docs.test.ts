import { readFileSync } from "node:fs";
import path from "node:path";
import { evaluate } from "@mdx-js/mdx";
import type { Link, Root } from "mdast";
import { createElement } from "react";
import * as runtime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { DOC_COMPONENTS } from "../../components/docs/doc-components";
import { splitFrontmatter } from "../../components/markdown/frontmatter";
import { DOC_LOCALE_KEYS } from "./config";
import { extractDoc } from "./extract";
import { DOC_PAGES, docHref, localizedPath, neighbours, pageBySlug, resolveDocLink } from "./pages";
import { type SearchPage, searchDocs } from "./search";

const page = (file: string) => {
  const p = DOC_PAGES.find((x) => x.file === file);
  if (!p) throw new Error(file);
  return p;
};

describe("文档页面和地址", () => {
  it("目录里的 index 页对应目录本身的地址", () => {
    expect(docHref("zh", page("develop/index.mdx"))).toBe("/docs/develop");
    expect(docHref("en", page("intro/quick-start.mdx"))).toBe("/en/docs/intro/quick-start");
    expect(pageBySlug(["develop"])).toBe(page("develop/index.mdx"));
    expect(pageBySlug([])).toBeUndefined();
    expect(pageBySlug(["nope"])).toBeUndefined();
  });

  it("相对链接相对的是源文件所在目录，不是网址", () => {
    // develop/index.mdx 的网址是 /docs/develop（没有结尾斜杠），按网址解析 ./skills 会错成 /docs/skills
    expect(resolveDocLink("./skills", page("develop/index.mdx"), "zh")).toBe("/docs/develop/skills");
    expect(resolveDocLink("../deep-dive/what-it-is", page("develop/plugins.mdx"), "zh")).toBe(
      "/docs/deep-dive/what-it-is",
    );
    expect(resolveDocLink("./", page("develop/skills.mdx"), "en")).toBe("/en/docs/develop");
    expect(resolveDocLink("./persona#语音", page("intro/quick-start.mdx"), "zh")).toBe("/docs/intro/persona#语音");
    expect(resolveDocLink("./plugins.md", page("develop/skills.mdx"), "zh")).toBe("/docs/develop/plugins");
    expect(resolveDocLink("./plugins.mdx", page("develop/skills.mdx"), "zh")).toBe("/docs/develop/plugins");
  });

  it("外链、站内绝对路径和锚点原样返回；指向不存在的页面报错", () => {
    expect(resolveDocLink("https://example.com/a", page("intro/index.mdx"), "zh")).toBe("https://example.com/a");
    expect(resolveDocLink("/docs/images/a.svg", page("intro/index.mdx"), "zh")).toBe("/docs/images/a.svg");
    expect(resolveDocLink("#初心", page("intro/index.mdx"), "zh")).toBe("#初心");
    expect(() => resolveDocLink("./nope", page("intro/index.mdx"), "zh")).toThrow(/不存在/);
  });

  it("换语言只换前缀，前缀整段匹配", () => {
    expect(localizedPath("/docs/intro/brain", "en")).toBe("/en/docs/intro/brain");
    expect(localizedPath("/en/docs/intro/brain", "zh")).toBe("/docs/intro/brain");
    expect(localizedPath("/docs", "en")).toBe("/en/docs");
    expect(localizedPath("/docsx", "en")).toBe("/en/docs");
  });

  it("上一页/下一页跨分组按目录顺序走", () => {
    const first = DOC_PAGES[0];
    const last = DOC_PAGES.at(-1);
    if (!first || !last) throw new Error("empty");
    expect(neighbours(first).prev).toBeUndefined();
    expect(neighbours(last).next).toBeUndefined();
    expect(neighbours(page("develop/index.mdx")).prev).toBe(page("intro/commands.mdx"));
  });
});

describe("大纲和搜索分段", () => {
  const md = "# 标题\n\n开头。\n\n## 安装\n\n装好。\n\n### 安装\n\n同名。\n\n#### 不进大纲\n\n## `code` 与 *强调*\n";

  it("标题 id 和页面一样：按顺序编号，重名加 -1", () => {
    const { outline } = extractDoc(md, "标题");
    expect(outline).toEqual([
      { depth: 2, text: "安装", id: "安装" },
      { depth: 3, text: "安装", id: "安装-1" },
      { depth: 2, text: "code 与 强调", id: "code-与-强调" },
    ]);
  });

  it("页首一段 + 每个二、三级标题一段，四级标题的内容并进上一段", () => {
    const { sections } = extractDoc(md, "标题");
    expect(sections.map((s) => [s.heading, s.id, s.text])).toEqual([
      ["标题", "", "开头。"],
      ["安装", "安装", "装好。"],
      ["安装", "安装-1", "同名。"],
      ["code 与 强调", "code-与-强调", ""],
    ]);
  });

  it("搜索：几个词都要出现，标题命中排前面，结果带命中位置", () => {
    const pages: SearchPage[] = [
      {
        href: "/docs/a",
        title: "技能",
        group: "开发者",
        sections: [{ heading: "技能", id: "", text: "教智能体做事" }],
      },
      {
        href: "/docs/b",
        title: "插件",
        group: "开发者",
        sections: [{ heading: "附带技能", id: "附带技能", text: "插件可以附带技能文件" }],
      },
    ];
    const hits = searchDocs(pages, "技能");
    expect(hits.map((h) => h.href)).toEqual(["/docs/a", "/docs/b#附带技能"]);
    expect(searchDocs(pages, "插件 文件").map((h) => h.href)).toEqual(["/docs/b#附带技能"]);
    expect(searchDocs(pages, "  ")).toEqual([]);
    const [hit] = searchDocs(pages, "附带");
    expect(hit?.match && hit.snippet.slice(...hit.match)).toBe("附带");
  });
});

describe("文档里的组件", () => {
  it("正文用了没登记的组件，渲染时报错（不会悄悄空着）", async () => {
    const { default: Content } = await evaluate("# 标题\n\n<NotRegistered />", { ...runtime });
    expect(() => renderToStaticMarkup(createElement(Content, { components: DOC_COMPONENTS }))).toThrow(/NotRegistered/);
  });
});

describe("文档内容", () => {
  const root = path.resolve(import.meta.dirname, "../../../content/docs");
  const parse = (text: string) => unified().use(remarkParse).use(remarkMdx).use(remarkGfm).parse(text) as Root;

  for (const locale of DOC_LOCALE_KEYS) {
    for (const p of DOC_PAGES) {
      it(`${locale}/${p.file}：有 title，MDX 能编译渲染，相对链接都指向存在的页面和标题`, async () => {
        const { yaml, body } = splitFrontmatter(readFileSync(path.join(root, locale, p.file), "utf8"));
        expect((parseYaml(yaml) as { title?: string }).title).toBeTruthy();
        const { default: Content } = await evaluate(body, { ...runtime, remarkPlugins: [remarkGfm] });
        expect(renderToStaticMarkup(createElement(Content, { components: DOC_COMPONENTS }))).not.toBe("");
        const links: string[] = [];
        visit(parse(body), "link", (node: Link) => {
          links.push(node.url);
        });
        for (const url of links.filter((u) => !/^([a-z][a-z0-9+.-]*:|\/)/i.test(u))) {
          const href = resolveDocLink(url, p, locale);
          const [target, hash] = href.split("#");
          if (!hash) continue;
          const targetPage = target ? DOC_PAGES.find((x) => docHref(locale, x) === target) : p;
          if (!targetPage) throw new Error(`${href} 不是文档页`);
          const targetBody = splitFrontmatter(readFileSync(path.join(root, locale, targetPage.file), "utf8")).body;
          const ids = extractDoc(targetBody, "").outline.map((o) => o.id);
          expect(ids, `${locale}/${p.file} 里的 ${url}`).toContain(decodeURIComponent(hash));
        }
      });
    }
  }
});
