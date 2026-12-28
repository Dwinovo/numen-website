import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { AppSidebar } from "@/components/admin/AppSidebar";
import { SidebarInset, SidebarProvider } from "@/components/admin/ui/sidebar";
import { ADMIN_GROUPS, adminNavFor } from "@/server/admin";
import { requireViewer } from "@/server/session";

/** 管理后台：侧栏只列有权限的栏目，一个都没有就当作页面不存在。各页面自己再检查一次权限 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await requireViewer("/admin");
  const nav = await adminNavFor(viewer);
  if (nav.length === 0) notFound();
  // 侧栏收起还是展开记在 Cookie 里（shadcn 侧栏的做法），刷新后保持
  const open = (await cookies()).get("sidebar_state")?.value !== "false";
  return (
    <SidebarProvider defaultOpen={open}>
      <AppSidebar
        groups={ADMIN_GROUPS}
        nav={nav}
        viewer={{ username: viewer.username, displayName: viewer.displayName }}
      />
      <SidebarInset>
        <AdminTopbar nav={nav} />
        <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
