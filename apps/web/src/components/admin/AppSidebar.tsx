"use client";
import { ChevronsUpDown, House, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_ICONS } from "@/components/admin/icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/admin/ui/sidebar";
import { Avatar } from "@/components/site/Avatar";
import { MarkSquare } from "@/components/site/Brand";
import { authClient } from "@/lib/auth-client";
import type { AdminNavItem } from "@/server/admin";

/** 当前在哪个栏目：路径等于栏目地址，或在它下面（看板 /admin 只认它自己） */
export const isCurrent = (pathname: string, href: string) =>
  pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));

/** 管理后台的侧栏：按分组列出有权限的栏目，带待办数；底部是当前账号 */
export function AppSidebar({
  groups,
  nav,
  viewer,
}: {
  groups: readonly string[];
  nav: readonly AdminNavItem[];
  viewer: { username: string; displayName: string };
}) {
  const pathname = usePathname();
  const signOut = async () => {
    await authClient.signOut();
    window.location.assign("/");
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                {/* 菜单按钮把直接放在里面的图标都压成 16px，品牌图标和头像要包一层 */}
                <span className="size-8 shrink-0">
                  <MarkSquare className="size-full" />
                </span>
                <span className="grid leading-tight">
                  <span className="font-semibold">言出法随</span>
                  <span className="text-xs text-muted-foreground">管理后台</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => {
          const items = nav.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{group}</SidebarGroupLabel>
              <SidebarMenu>
                {items.map((item) => {
                  const Icon = ADMIN_ICONS[item.icon];
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={isCurrent(pathname, item.href)} tooltip={item.label}>
                        <Link href={item.href}>
                          <Icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                      {item.pending ? <SidebarMenuBadge>{item.pending}</SidebarMenuBadge> : null}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                  <span className="size-8 shrink-0">
                    <Avatar username={viewer.username} size={32} />
                  </span>
                  <span className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-medium">{viewer.displayName}</span>
                    <span className="truncate text-xs text-muted-foreground">@{viewer.username}</span>
                  </span>
                  <ChevronsUpDown className="ml-auto" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
              >
                <DropdownMenuLabel className="font-normal text-muted-foreground">@{viewer.username}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <a href="/">
                    <House />
                    回到网站
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href="/settings">
                    <Settings />
                    账号设置
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => void signOut()}>
                  <LogOut />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
