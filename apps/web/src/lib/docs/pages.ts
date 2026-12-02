import { DOC_LOCALES, DOC_STRUCTURE, type DocLocale, type DocPath } from "./config";

/** 文档里的一页在站内的各种叫法：配置里的路径、源文件、网址、路由参数 */
export interface DocPage {
  path: DocPath;
  group: string;
  /** 相对语言目录的源文件，如 intro/index.mdx */
  file: string;
  /** 路由参数（[...slug]），如 ['intro', 'quick-start'] */
  slug: string[];
}

const fileOf = (path: DocPath) => `${path.endsWith("/") ? `${path}index` : path}.mdx`;
const slugOf = (path: DocPath) => path.replace(/\/$/, "").split("/").filter(Boolean);

/** 全部页面，按阅读顺序 */
export const DOC_PAGES: readonly DocPage[] = DOC_STRUCTURE.flatMap(({ group, pages }) =>
  pages.map((path) => ({ path, group, file: fileOf(path), slug: slugOf(path) })),
);

export const docHref = (locale: DocLocale, page: DocPage) => [DOC_LOCALES[locale].prefix, ...page.slug].join("/");

/** 文档首页（/docs）就是第一页 */
export const FIRST_PAGE = DOC_PAGES[0] as DocPage;

export function pageBySlug(slug: readonly string[] | undefined): DocPage | undefined {
  const key = (slug ?? []).join("/");
  return DOC_PAGES.find((p) => p.slug.join("/") === key);
}

/**
 * 同一页换成另一种语言的地址（两种语言的目录结构一一对应，只换前缀）；
 * 前缀要整段匹配（/docs 不能匹配 /docsx），不是文档的地址返回该语言的文档首页
 */
export function localizedPath(pathname: string, to: DocLocale): string {
  const from = (Object.keys(DOC_LOCALES) as DocLocale[])
    .map((l) => DOC_LOCALES[l].prefix)
    .sort((a, b) => b.length - a.length)
    .find((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return from === undefined ? DOC_LOCALES[to].prefix : DOC_LOCALES[to].prefix + pathname.slice(from.length);
}

export function neighbours(page: DocPage): { prev?: DocPage; next?: DocPage } {
  const i = DOC_PAGES.indexOf(page);
  return { prev: DOC_PAGES[i - 1], next: DOC_PAGES[i + 1] };
}

/**
 * 正文里的相对链接（./skills、../deep-dive/what-it-is、./persona#语音）相对的是源文件所在的目录，
 * 和 GitHub 上看源文件时的意思一样；换成这种语言里对应页面的网址。
 * 外链、站内绝对路径（/docs/images/…）、只有锚点的链接原样返回。
 * 指向的页面不在 DOC_STRUCTURE 里就报错：构建时就能发现写错的链接。
 */
export function resolveDocLink(href: string, from: DocPage, locale: DocLocale): string {
  if (/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return href;
  const url = new URL(href, `file:///${from.file}`);
  const target = decodeURIComponent(url.pathname.slice(1));
  // 链接里可以不写扩展名，也可以写 .md / .mdx
  const file = target === "" || target.endsWith("/") ? `${target}index.mdx` : target.replace(/(\.mdx?)?$/, ".mdx");
  const page = DOC_PAGES.find((p) => p.file === file);
  if (!page) throw new Error(`文档 ${locale}/${from.file} 里的链接 ${href} 指向的页面不存在（${file}）`);
  // 锚点保持原文（中文标题的 id 就是中文），不留 URL 里的百分号编码
  return docHref(locale, page) + decodeURIComponent(url.hash);
}
