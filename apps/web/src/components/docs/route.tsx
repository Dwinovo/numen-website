import { ArrowLeft, ArrowRight, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { DocMdx } from "@/components/markdown/DocMdx";
import { DOC_LOCALE_KEYS, DOC_LOCALES, DOCS_SOURCE_URL, type DocLocale } from "@/lib/docs/config";
import { DOC_PAGES, docHref, FIRST_PAGE, neighbours, pageBySlug, resolveDocLink } from "@/lib/docs/pages";
import { loadDoc } from "@/server/docs";
import { DocsOutline } from "./DocsOutline";
import { DOC_COMPONENTS } from "./doc-components";
import styles from "./docs.module.css";

/**
 * 文档页的路由逻辑，两种语言的 [[...slug]]/page.tsx 都只是把语言传进来。
 * 全部页面在构建时生成；/docs 本身跳到第一页。
 */

export const docStaticParams = () => [{ slug: [] }, ...DOC_PAGES.map((p) => ({ slug: p.slug }))];

export async function docMetadata(locale: DocLocale, slug: string[] | undefined): Promise<Metadata> {
  // /docs 本身只负责跳转，没有自己的标题
  const page = pageBySlug(slug);
  if (!page) return {};
  const doc = await loadDoc(locale, page);
  return {
    title: `${doc.title} · ${DOC_LOCALES[locale].siteTitle}`,
    description: doc.description || undefined,
    alternates: {
      languages: Object.fromEntries(DOC_LOCALE_KEYS.map((l) => [DOC_LOCALES[l].lang, docHref(l, page)])),
    },
  };
}

export async function DocPageView({ locale, slug }: { locale: DocLocale; slug: string[] | undefined }) {
  if (!slug?.length) permanentRedirect(docHref(locale, FIRST_PAGE));
  const page = pageBySlug(slug);
  if (!page) notFound();
  const config = DOC_LOCALES[locale];
  const doc = await loadDoc(locale, page);
  const { prev, next } = neighbours(page);
  const [prevDoc, nextDoc] = await Promise.all([
    prev ? loadDoc(locale, prev) : undefined,
    next ? loadDoc(locale, next) : undefined,
  ]);

  return (
    <div className={styles.page}>
      <article className={styles.article}>
        <DocMdx
          text={doc.body}
          resolveLink={(href) => resolveDocLink(href, page, locale)}
          alerts={config.alerts}
          components={DOC_COMPONENTS}
        />
        <footer className={styles.articleFooter}>
          <a
            className={styles.editLink}
            href={`${DOCS_SOURCE_URL}/${locale}/${page.file}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Pencil size={14} aria-hidden="true" />
            {config.ui.editOnGitHub}
          </a>
          <nav className={styles.pager} aria-label={`${config.ui.prev} / ${config.ui.next}`}>
            {prevDoc && (
              <Link className={styles.pagerLink} href={prevDoc.href} rel="prev">
                <small>
                  <ArrowLeft size={14} aria-hidden="true" />
                  {config.ui.prev}
                </small>
                {prevDoc.title}
              </Link>
            )}
            {nextDoc && (
              <Link className={styles.pagerLink} href={nextDoc.href} rel="next" data-next="">
                <small>
                  {config.ui.next}
                  <ArrowRight size={14} aria-hidden="true" />
                </small>
                {nextDoc.title}
              </Link>
            )}
          </nav>
        </footer>
      </article>
      <DocsOutline items={doc.outline} label={config.ui.outline} />
    </div>
  );
}
