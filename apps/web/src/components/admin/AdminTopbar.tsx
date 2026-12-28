"use client";
import { usePathname } from "next/navigation";
import { isCurrent } from "@/components/admin/AppSidebar";
import { Separator } from "@/components/admin/ui/separator";
import { SidebarTrigger } from "@/components/admin/ui/sidebar";
import type { AdminNavItem } from "@/server/admin";

/** 内容区顶上的一条：收起侧栏的按钮和当前栏目 */
export function AdminTopbar({ nav }: { nav: readonly AdminNavItem[] }) {
  const pathname = usePathname();
  const section = nav.find((item) => isCurrent(pathname, item.href));
  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur lg:px-6">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
      {section && section.group !== section.label && (
        <>
          <span className="text-sm text-muted-foreground">{section.group}</span>
          <span className="text-sm text-muted-foreground">/</span>
        </>
      )}
      {section && <span className="text-sm font-medium">{section.label}</span>}
    </header>
  );
}
