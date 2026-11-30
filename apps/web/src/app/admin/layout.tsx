import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/admin/AdminNav";
import styles from "@/components/admin/admin.module.css";
import { adminSectionsFor } from "@/server/admin";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "管理后台 · 言出法随", robots: { index: false } };

/** 管理后台：只显示有权限的栏目，一个都没有就当作页面不存在。各页面自己再检查一次权限 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await requireViewer("/admin");
  const sections = await adminSectionsFor(viewer.userId);
  if (sections.length === 0) notFound();
  return (
    <main className="gutter">
      <div className={`wrap ${styles.shell}`}>
        <div className={styles.top}>
          <strong>管理后台</strong>
          <AdminNav sections={sections.map(({ href, label }) => ({ href, label }))} />
        </div>
        {children}
      </div>
    </main>
  );
}
