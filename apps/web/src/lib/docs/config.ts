import type { AlertLabels } from "@/components/markdown/shared";

/**
 * 站点文档的配置，文档相关的一切（目录、上一页/下一页、搜索、llms.txt、语言切换）都从这里生成。
 * 正文是 MDX，在 apps/web/content/docs/<语言>/ 下，两种语言的目录结构一一对应；页面标题取各页 YAML 头里的 title，不在这里重复写。
 * 加新页面：放进对应目录，再在 DOC_STRUCTURE 里加上路径。
 */

export type DocLocale = "zh" | "en";

/** 一页的路径，相对语言目录：'intro/quick-start' 对应 intro/quick-start.mdx；以 / 结尾的 'intro/' 是该目录的 index.mdx */
export type DocPath = string;

/** 左侧目录：分组和组里的页面，顺序就是阅读顺序（上一页/下一页按它走） */
export const DOC_STRUCTURE: readonly { group: string; pages: readonly DocPath[] }[] = [
  {
    group: "intro",
    pages: ["intro/", "intro/quick-start", "intro/brain", "intro/persona", "intro/abilities", "intro/commands"],
  },
  { group: "develop", pages: ["develop/", "develop/skills", "develop/dependencies", "develop/plugins"] },
  { group: "deep-dive", pages: ["deep-dive/what-it-is", "deep-dive/controlling", "deep-dive/evaluation"] },
];

export interface DocLocaleConfig {
  /** 这种语言的文档在站内的前缀 */
  prefix: string;
  /** <html lang> 和 hreflang */
  lang: string;
  /** 语言切换里显示的名字 */
  label: string;
  /** 页面标题后缀 */
  siteTitle: string;
  groups: Record<string, string>;
  ui: {
    toc: string;
    outline: string;
    prev: string;
    next: string;
    search: string;
    noResults: string;
    editOnGitHub: string;
  };
  alerts: AlertLabels;
}

export const DOC_LOCALES: Record<DocLocale, DocLocaleConfig> = {
  zh: {
    prefix: "/docs",
    lang: "zh-CN",
    label: "简体中文",
    siteTitle: "言出法随文档",
    groups: { intro: "简介", develop: "开发者", "deep-dive": "深入其中" },
    ui: {
      toc: "目录",
      outline: "本页大纲",
      prev: "上一页",
      next: "下一页",
      search: "搜索文档",
      noResults: "没有找到",
      editOnGitHub: "在 GitHub 上编辑此页",
    },
    alerts: { note: "说明", tip: "提示", important: "重要", warning: "注意", caution: "警告" },
  },
  en: {
    prefix: "/en/docs",
    lang: "en",
    label: "English",
    siteTitle: "Numen Docs",
    groups: { intro: "Introduction", develop: "Developers", "deep-dive": "Deep Dive" },
    ui: {
      toc: "Contents",
      outline: "On this page",
      prev: "Previous",
      next: "Next",
      search: "Search docs",
      noResults: "No results",
      editOnGitHub: "Edit this page on GitHub",
    },
    alerts: { note: "Note", tip: "Tip", important: "Important", warning: "Warning", caution: "Caution" },
  },
};

export const DOC_LOCALE_KEYS = Object.keys(DOC_LOCALES) as DocLocale[];

/** 给 AI 读的 llms.txt（目录）和 llms-full.txt（全文）：以英文文档为准 */
export const LLMS = {
  locale: "en" as DocLocale,
  title: "Numen (言出法随)",
  description:
    "An embodied AI agent that runs inside Minecraft as a mod: it explores the world, makes its own decisions and takes action to get tasks done.",
};

/** 文档源文件在仓库里的位置（「在 GitHub 上编辑此页」用） */
export const DOCS_SOURCE_URL = "https://github.com/Dwinovo/numen-website/blob/main/apps/web/content/docs";
