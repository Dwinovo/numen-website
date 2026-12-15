import { isId } from "@numen/kernel";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/admin/admin.module.css";
import { formatTime } from "@/components/admin/labels";
import manage from "@/components/catalog/manage.module.css";
import { ActionForm } from "@/components/forms/ActionForm";
import formStyles from "@/components/forms/forms.module.css";
import { profileHref } from "@/components/site/links";
import { requireSection } from "@/server/admin";
import { container } from "@/server/container";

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
      <div className={styles.head}>
        <div>
          <p className={styles.sub}>
            <Link href="/admin/users">用户</Link>
          </p>
          <h1>
            @{user.username} <span className={styles.muted}>{user.displayName}</span>
          </h1>
        </div>
        {user.bannedAt && (
          <span className={manage.badge} data-status="banned">
            已封禁
          </span>
        )}
      </div>

      <section className={styles.panel} aria-label="基本信息">
        <h2>基本信息</h2>
        <dl className={styles.facts}>
          <dt>用户 ID</dt>
          <dd>
            <code>{user.userId}</code>
          </dd>
          <dt>邮箱</dt>
          <dd>{user.official ? "系统账号，不能登录" : user.email}</dd>
          <dt>手机号</dt>
          <dd>{user.phone ?? "—"}</dd>
          <dt>注册时间</dt>
          <dd>{formatTime(user.joinedAt)}</dd>
          {user.bannedAt && (
            <>
              <dt>封禁</dt>
              <dd>
                {formatTime(user.bannedAt)}：{user.banReason}
              </dd>
            </>
          )}
        </dl>
        <p>
          <Link href={`/admin/audit?actor=${user.userId}`}>看这个人的操作记录</Link>
          {" · "}
          <Link href={profileHref(user.username)}>公开主页</Link>
        </p>
      </section>

      <section className={styles.panel} aria-label="角色">
        <h2>角色</h2>
        <p className={styles.muted}>只能授予或撤销自己拥有全部权限的角色。</p>
        <ul className={styles.records}>
          {roles.map((r) => {
            const granted = has.has(r.key);
            return (
              <li key={r.key}>
                <div className={formStyles.row}>
                  <strong>{r.name}</strong>
                  <span className={styles.muted}>{r.description}</span>
                  <ActionForm
                    endpoint={`/api/identity/users/${user.userId}/roles`}
                    body={{ roleKey: r.key, granted: !granted }}
                    label={granted ? "撤销" : "授予"}
                    confirm={`${granted ? "撤销" : "授予"} @${user.username} 的「${r.name}」角色？`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {!user.official && !self && (
        <section className={styles.panel} aria-label="封禁">
          <h2>封禁</h2>
          {user.bannedAt ? (
            <div>
              <ActionForm
                endpoint={`/api/identity/users/${user.userId}/ban`}
                body={{ banned: false }}
                label="解封"
                confirm={`解封 @${user.username}？发布的内容会重新显示。`}
              />
            </div>
          ) : (
            <>
              <p className={styles.muted}>封禁后立即退出登录、不能再登录，发布的内容全部隐藏；解封后恢复。</p>
              <div>
                <ActionForm
                  endpoint={`/api/identity/users/${user.userId}/ban`}
                  body={{ banned: true }}
                  label="封禁"
                  tone="danger"
                  reason={{ label: "封禁原因（会留在记录里）", required: true }}
                />
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
