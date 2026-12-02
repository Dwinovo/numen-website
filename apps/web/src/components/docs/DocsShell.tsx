import type { ReactNode } from "react";
import { DOC_LOCALE_KEYS, DOC_LOCALES, DOC_STRUCTURE, type DocLocale } from "@/lib/docs/config";
import { loadAllDocs } from "@/server/docs";
import { DocsNav, type NavGroup } from "./DocsNav";
import { DocsSearch } from "./DocsSearch";
import styles from "./docs.module.css";

/**
 * 文档的版式（两种语言共用，由各自的 layout.tsx 传入语言）：左边搜索、目录和语言切换，右边是页面。
 * 目录照 DOC_STRUCTURE 生成，页面名取各页的 title。
 */
export async function DocsShell({ locale, children }: { locale: DocLocale; children: ReactNode }) {
  const config = DOC_LOCALES[locale];
  const docs = await loadAllDocs(locale);
  const groups: NavGroup[] = DOC_STRUCTURE.map(({ group }) => ({
    label: config.groups[group] ?? group,
    items: docs.filter((d) => d.page.group === group).map((d) => ({ href: d.href, title: d.title })),
  }));
  const locales = DOC_LOCALE_KEYS.map((l) => ({ locale: l, label: DOC_LOCALES[l].label }));

  return (
    <div className={`${styles.shell} gutter`} lang={config.lang}>
      <aside className={styles.sidebar}>
        <DocsSearch
          indexUrl={`${config.prefix}/search.json`}
          placeholder={config.ui.search}
          noResults={config.ui.noResults}
        />
        <DocsNav groups={groups} label={config.ui.toc} current={locale} locales={locales} />
      </aside>
      <div className={styles.main}>{children}</div>
    </div>
  );
}
