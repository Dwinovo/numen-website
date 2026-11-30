import "server-only";
import { auditPermissions } from "@numen/audit";
import { identityPermissions } from "@numen/identity";
import { moderationPermissions } from "@numen/moderation";
import { notFound } from "next/navigation";
import { container } from "./container";
import { readerActor, requireViewer } from "./session";

/** 管理后台的各个栏目和看它要的权限。加栏目只加一行；没有权限的人看不到对应栏目 */
const SECTIONS = [
  { href: "/admin/reviews", label: "审核", permission: moderationPermissions.reviewView.key },
  { href: "/admin/resources", label: "资源", permission: moderationPermissions.contentTakedown.key },
  { href: "/admin/reports", label: "举报", permission: moderationPermissions.reportHandle.key },
  { href: "/admin/users", label: "用户", permission: identityPermissions.userView.key },
  { href: "/admin/audit", label: "操作日志", permission: auditPermissions.logView.key },
] as const;

export type AdminSection = (typeof SECTIONS)[number];

export async function adminSectionsFor(userId: string): Promise<AdminSection[]> {
  const granted = await container().identity.authorization.permissionsOf(userId);
  return SECTIONS.filter((s) => granted.has(s.permission));
}

/** 后台各页面开头调用：要登录，要有这个栏目的权限，否则当作页面不存在 */
export async function requireSection(href: AdminSection["href"]) {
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
