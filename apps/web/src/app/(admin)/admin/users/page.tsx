import type { UserAdminRow } from "@numen/identity";
import type { Metadata } from "next";
import Link from "next/link";
import { formatTime } from "@/components/admin/labels";
import { type Column, DataTable } from "@/components/admin/list/DataTable";
import { ListPagination } from "@/components/admin/list/ListPagination";
import { ListToolbar } from "@/components/admin/list/ListToolbar";
import { listHref, pageOf, param, type SearchParams } from "@/components/admin/list/params";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/admin/ui/badge";
import { Avatar } from "@/components/site/Avatar";
import { requireSection } from "@/server/admin";
import { container } from "@/server/container";

export const metadata: Metadata = { title: "用户" };

type Props = { searchParams: Promise<SearchParams> };
const PATH = "/admin/users";

const columns: Column<UserAdminRow>[] = [
  {
    id: "user",
    header: "用户",
    cell: (u) => (
      <Link className="group flex items-center gap-3" href={`${PATH}/${u.userId}`}>
        <Avatar username={u.username} size={32} />
        <span className="grid gap-0.5">
          <span className="font-medium group-hover:underline">@{u.username}</span>
          <span className="text-xs text-muted-foreground">{u.displayName}</span>
        </span>
      </Link>
    ),
  },
  {
    id: "contact",
    header: "联系方式",
    cell: (u) => (
      <div className="grid gap-0.5">
        <span>{u.official ? "系统账号" : u.email}</span>
        {u.phone && <span className="text-xs text-muted-foreground">{u.phone}</span>}
      </div>
    ),
  },
  {
    id: "roles",
    header: "角色",
    cell: (u) => (
      <div className="flex flex-wrap gap-1">
        {u.roles.map((r) => (
          <Badge key={r.key} variant="secondary">
            {r.name}
          </Badge>
        ))}
      </div>
    ),
  },
  {
    id: "status",
    header: "状态",
    cell: (u) =>
      u.bannedAt ? (
        <StatusBadge tone="danger">已封禁</StatusBadge>
      ) : (
        <StatusBadge tone="muted">{u.official ? "系统" : "正常"}</StatusBadge>
      ),
  },
  {
    id: "joined",
    header: "注册于",
    cellClassName: "whitespace-nowrap text-muted-foreground",
    cell: (u) => formatTime(u.joinedAt),
  },
];

/** 用户管理：搜索用户，点进去封禁、改角色 */
export default async function AdminUsersPage({ searchParams }: Props) {
  const { actor } = await requireSection(PATH);
  const sp = await searchParams;
  const q = param(sp, "q");
  const result = await container().identity.accounts.search({ q, page: pageOf(sp) }, actor);

  return (
    <>
      <PageHeader title="用户" description="点进用户可以改角色、封禁和解封；手机号只显示部分" />
      <ListToolbar search={{ placeholder: "用户名、显示名、邮箱或用户 ID" }} />
      <DataTable columns={columns} rows={result.items} rowKey={(u) => u.userId} empty="没有找到用户" />
      <ListPagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        href={(page) => listHref(PATH, { q }, { page: String(page) })}
      />
    </>
  );
}
