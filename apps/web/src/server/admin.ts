import "server-only";
import { analyticsPermissions } from "@numen/analytics";
import { auditPermissions } from "@numen/audit";
import type { Viewer } from "@numen/identity";
import { identityPermissions } from "@numen/identity";
import type { Actor } from "@numen/kernel";
import { moderationPermissions } from "@numen/moderation";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { AdminIcon } from "@/components/admin/icons";
import { container } from "./container";
import { readerActor, requireViewer } from "./session";

/** 侧栏里栏目的分组，按这个顺序显示 */
export const ADMIN_GROUPS = ["总览", "内容", "用户", "系统"] as const;

interface SectionDefinition {
  href: string;
  label: string;
  group: (typeof ADMIN_GROUPS)[number];
  icon: AdminIcon;
  /** 看这个栏目要的权限 */
  permission: string;
  /** 侧栏上显示的待办数（待审核、待处理的举报）；没有待办的栏目不给 */
  pending?: (actor: Actor) => Promise<number>;
}

/** 管理后台的各个栏目和看它要的权限。加栏目只加一行；没有权限的人看不到对应栏目 */
const SECTIONS = [
  {
    href: "/admin",
    label: "数据看板",
    group: "总览",
    icon: "dashboard",
    permission: analyticsPermissions.dashboardView.key,
  },
  {
    href: "/admin/reviews",
    label: "审核",
    group: "内容",
    icon: "reviews",
    permission: moderationPermissions.reviewView.key,
    pending: async (actor) => (await container().moderation.review.stats(actor)).open,
  },
  {
    href: "/admin/resources",
    label: "资源",
    group: "内容",
    icon: "resources",
    permission: moderationPermissions.contentTakedown.key,
  },
  {
    href: "/admin/reports",
    label: "举报",
    group: "内容",
    icon: "reports",
    permission: moderationPermissions.reportHandle.key,
    pending: async (actor) => (await container().moderation.reports.stats(actor)).targets,
  },
  { href: "/admin/users", label: "用户", group: "用户", icon: "users", permission: identityPermissions.userView.key },
  { href: "/admin/audit", label: "操作日志", group: "系统", icon: "audit", permission: auditPermissions.logView.key },
] as const satisfies readonly SectionDefinition[];

type Section = (typeof SECTIONS)[number];
export type AdminHref = Section["href"];

/** 侧栏上的一个栏目（传给浏览器的部分） */
export interface AdminNavItem {
  href: AdminHref;
  label: string;
  group: (typeof ADMIN_GROUPS)[number];
  icon: AdminIcon;
  pending: number | null;
}

/** 当前用户的所有权限：后台栏目和看板上的卡片按各自的权限显示。同一个请求里只查一次 */
export const permissionsOf = cache(
  (userId: string): Promise<ReadonlySet<string>> => container().identity.authorization.permissionsOf(userId),
);

/** 这个人能看的栏目 */
export async function adminSectionsFor(userId: string): Promise<Section[]> {
  const granted = await permissionsOf(userId);
  return SECTIONS.filter((s) => granted.has(s.permission));
}

/** 侧栏：能看的栏目，带上待办数 */
export async function adminNavFor(viewer: Viewer): Promise<AdminNavItem[]> {
  const actor = readerActor(viewer);
  const sections = await adminSectionsFor(viewer.userId);
  return Promise.all(
    sections.map(async ({ href, label, group, icon, ...rest }) => ({
      href,
      label,
      group,
      icon,
      pending: "pending" in rest ? await rest.pending(actor) : null,
    })),
  );
}

/** 后台各页面开头调用：要登录，要有这个栏目的权限，否则当作页面不存在 */
export async function requireSection(href: AdminHref) {
  const viewer = await requireViewer(href);
  const section = SECTIONS.find((s) => s.href === href)!;
  if (!(await container().identity.authorization.can(viewer.userId, section.permission))) notFound();
  return { viewer, actor: readerActor(viewer) };
}

/** 后台列表里把用户 ID 换成用户名；被封禁的人也要显示 */
export const usersByIds = (ids: readonly (string | null)[]) =>
  container().identity.accounts.authorsByIds(
    ids.filter((id): id is string => id !== null),
    { includeBanned: true },
  );
