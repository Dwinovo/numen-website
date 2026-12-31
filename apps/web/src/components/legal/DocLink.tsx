import Link from "next/link";
import type { LegalDoc } from "./docs";

/** 链到一份站务文件，文字就是文件名（名称和地址都取自登记表 docs.ts） */
export function DocLink({ doc, newTab = false }: { doc: LegalDoc; newTab?: boolean }) {
  if (newTab)
    return (
      <a href={doc.href} target="_blank" rel="noreferrer">
        {doc.label}
      </a>
    );
  return <Link href={doc.href}>{doc.label}</Link>;
}
