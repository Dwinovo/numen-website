import { Copyright, HeartHandshake, Lock, type LucideIcon, Scale } from "lucide-react";
import type { Metadata } from "next";

/**
 * 站务文件（用户协议、社区规范、版权投诉、隐私政策）的登记表：地址、名称、图标、日期都只写在这里。
 * 侧栏目录、页脚、注册时的同意勾选、文件之间的互相引用都从这里取，加一份文件、改个日期只改这一处。
 */
export interface LegalDoc {
  href: string;
  label: string;
  icon: LucideIcon;
  /** 最近一次修订的日期 */
  updated: string;
  /** 当前版本的生效日期 */
  effective: string;
}

export const TERMS: LegalDoc = {
  href: "/terms",
  label: "用户协议",
  icon: HeartHandshake,
  updated: "2026 年 12 月 30 日",
  effective: "Numen 0.1.9 正式上线之日",
};
export const GUIDELINES: LegalDoc = {
  href: "/guidelines",
  label: "社区规范",
  icon: Scale,
  updated: "2026 年 12 月 10 日",
  effective: "2026 年 12 月 10 日",
};
export const COPYRIGHT: LegalDoc = {
  href: "/copyright",
  label: "版权投诉",
  icon: Copyright,
  updated: "2026 年 12 月 10 日",
  effective: "2026 年 12 月 10 日",
};
export const PRIVACY: LegalDoc = {
  href: "/privacy",
  label: "隐私政策",
  icon: Lock,
  updated: "2026 年 12 月 30 日",
  effective: "Numen 0.1.9 正式上线之日",
};

/** 侧栏目录的分组 */
export const LEGAL_GROUPS: readonly { title: string; docs: readonly LegalDoc[] }[] = [
  { title: "平台", docs: [TERMS, GUIDELINES, COPYRIGHT] },
  { title: "隐私", docs: [PRIVACY] },
];
export const LEGAL_DOCS: readonly LegalDoc[] = LEGAL_GROUPS.flatMap((group) => group.docs);

/** 社区规范里「投诉和举报」一节的锚点；页脚的「投诉举报」链到这里（投诉举报入口是规定要求公示的） */
export const REPORT_ANCHOR = "report";
export const REPORT_HREF = `${GUIDELINES.href}#${REPORT_ANCHOR}`;

/** 文件页面的 metadata：标题跟着登记表走 */
export const legalMetadata = (doc: LegalDoc): Metadata => ({ title: `${doc.label} · 言出法随` });
