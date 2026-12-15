import { Bell, Heart, type LucideIcon, Package, Settings, Shield, UserRound } from "lucide-react";
import type { ViewerSummary } from "@/lib/viewer";

/** 个人中心的一页 */
export interface AccountPage {
  href: string;
  label: string;
  icon: LucideIcon;
  /** 名字后面的数字（如未读通知），0 不显示 */
  count?: (viewer: ViewerSummary) => number;
}

export interface AccountGroup {
  label: string;
  pages: readonly AccountPage[];
  /** 页头账号菜单里把这一组收成一项（去组里的第一页）；不给就逐页列出 */
  entry?: { label: string; icon: LucideIcon };
}

/**
 * 个人中心有哪些页、怎么分组：左边栏（AccountNav）和页头的账号菜单（AccountMenu）都按这里列，
 * 加一页只改这里。这些页都在 app/(account) 下，共用一个外框（左边栏 + 内容）。
 */
export const ACCOUNT_GROUPS: readonly AccountGroup[] = [
  {
    label: "内容",
    pages: [
      { href: "/notifications", label: "通知", icon: Bell, count: (v) => v.unread },
      { href: "/me/resources", label: "我的发布", icon: Package },
      { href: "/me/favorites", label: "我的收藏", icon: Heart },
    ],
  },
  {
    label: "设置",
    entry: { label: "账号设置", icon: Settings },
    pages: [
      { href: "/settings", label: "个人资料", icon: UserRound },
      { href: "/settings/security", label: "账号安全", icon: Shield },
    ],
  },
];

/** 账号菜单里这一组列哪几项：有 entry 的收成一项，去组里的第一页 */
export const menuPages = (group: AccountGroup): readonly AccountPage[] => {
  const first = group.pages[0];
  return group.entry && first ? [{ ...group.entry, href: first.href }] : group.pages;
};

/** 数字太大时显示成 99+ */
export const formatBadge = (n: number) => (n > 99 ? "99+" : String(n));
