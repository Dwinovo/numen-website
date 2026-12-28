import { isId } from "@numen/kernel";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminAction } from "@/components/admin/AdminAction";
import { Facts } from "@/components/admin/Facts";
import { formatTime } from "@/components/admin/labels";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Avatar } from "@/components/site/Avatar";
import { profileHref } from "@/components/site/links";
import { cn } from "@/lib/utils";
import { requireSection } from "@/server/admin";
import { container } from "@/server/container";

export const metadata: Metadata = { title: "用户" };

type Props = { params: Promise<{ userId: string }> };

/** 一个用户：基本信息、角色（逐个授予或撤销）、封禁和解封 */
export default async function AdminUserPage({ params }: Props) {
  const { viewer, actor } = await requireSection("/admin/users");
  const { userId } = await params;
  if (!isId(userId)) notFound();
  const { accounts, authorization } = container().identity;
  const [found, roles] = await Promise.all([accounts.search({ q: userId }, actor), authorization.roles()]);
  const user = found.items[0];
  if (!user) notFound();
  const has = new Set(user.roles.map((r) => r.key));
  const self = user.userId === viewer.userId;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/users", label: "用户" }}
        title={
          <span className="flex items-center gap-3">
            <Avatar username={user.username} size={40} />
            <span>
              @{user.username} <span className="font-normal text-muted-foreground">{user.displayName}</span>
            </span>
          </span>
        }
        actions={
          <>
            {user.bannedAt && <StatusBadge tone="danger">已封禁</StatusBadge>}
            <Link
              className="text-sm font-medium text-primary hover:underline"
              href={`/admin/audit?actor=${user.userId}`}
            >
              操作记录 →
            </Link>
            <a
              className="text-sm font-medium text-primary hover:underline"
              href={profileHref(user.username)}
              target="_blank"
              rel="noreferrer"
            >
              公开主页 →
            </a>
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>基本信息</CardTitle>
          </CardHeader>
          <CardContent>
            <Facts
              items={[
                [
                  "用户 ID",
                  <code key="id" className="font-mono text-xs">
                    {user.userId}
                  </code>,
                ],
                ["邮箱", user.official ? "系统账号，不能登录" : user.email],
                ["手机号", user.phone ?? "—"],
                ["注册时间", formatTime(user.joinedAt)],
                user.bannedAt && ["封禁", `${formatTime(user.bannedAt)}：${user.banReason ?? ""}`],
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>角色</CardTitle>
            <CardDescription>只能授予或撤销自己拥有全部权限的角色</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {roles.map((r) => {
                const granted = has.has(r.key);
                return (
                  <li key={r.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="grid min-w-0 flex-1 gap-0.5">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {r.name}
                        {granted && <StatusBadge tone="accent">已拥有</StatusBadge>}
                      </span>
                      <span className="text-xs text-muted-foreground">{r.description}</span>
                    </div>
                    <AdminAction
                      endpoint={`/api/identity/users/${user.userId}/roles`}
                      body={{ roleKey: r.key, granted: !granted }}
                      label={granted ? "撤销" : "授予"}
                      confirm={`${granted ? "撤销" : "授予"} @${user.username} 的「${r.name}」角色。`}
                    />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        {!user.official && !self && (
          <Card className={cn(!user.bannedAt && "border-destructive/40")}>
            <CardHeader>
              <CardTitle>{user.bannedAt ? "解封" : "封禁"}</CardTitle>
              <CardDescription>
                {user.bannedAt
                  ? "解封后可以重新登录，发布的内容重新显示"
                  : "封禁后立即退出登录、不能再登录，发布的内容全部隐藏；解封后恢复"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {user.bannedAt ? (
                <AdminAction
                  size="default"
                  endpoint={`/api/identity/users/${user.userId}/ban`}
                  body={{ banned: false }}
                  label="解封"
                  confirm={`解封 @${user.username}，发布的内容会重新显示。`}
                />
              ) : (
                <AdminAction
                  size="default"
                  endpoint={`/api/identity/users/${user.userId}/ban`}
                  body={{ banned: true }}
                  label="封禁"
                  tone="danger"
                  reason={{ label: "封禁原因（会留在记录里）", required: true }}
                />
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
