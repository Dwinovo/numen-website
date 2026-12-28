import { ClipboardCheck, Flag, LayoutDashboard, type LucideIcon, Package, ScrollText, Users } from "lucide-react";

/** 后台栏目的图标。栏目表（server/admin.ts）在服务端，只写图标名，侧栏在浏览器里按名字取图标 */
export const ADMIN_ICONS = {
  dashboard: LayoutDashboard,
  reviews: ClipboardCheck,
  resources: Package,
  reports: Flag,
  users: Users,
  audit: ScrollText,
} satisfies Record<string, LucideIcon>;

export type AdminIcon = keyof typeof ADMIN_ICONS;
