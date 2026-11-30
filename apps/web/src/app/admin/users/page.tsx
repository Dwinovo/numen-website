import Link from "next/link";
import styles from "@/components/admin/admin.module.css";
import { formatTime } from "@/components/admin/labels";
import manage from "@/components/catalog/manage.module.css";
import { Pagination } from "@/components/catalog/Pagination";
import { requireSection } from "@/server/admin";
import { container } from "@/server/container";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** 用户管理：搜索用户，点进去封禁、改角色 */
export default async function AdminUsersPage({ searchParams }: Props) {
  const { actor } = await requireSection("/admin/users");
  const sp = await searchParams;
  const q = first(sp.q)?.trim().slice(0, 64) || undefined;
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1);
  const result = await container().identity.accounts.search({ q, page }, actor);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (p: number) =>
    `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>用户</h1>
          <p className={styles.sub}>共 {result.total} 人</p>
        </div>
        <search className={styles.toolbar}>
          <form action="/admin/users">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="用户名、显示名、邮箱或用户 ID"
              aria-label="搜索用户"
            />
            <button className="btn btn-sm" type="submit">
              搜索
            </button>
          </form>
        </search>
      </div>

      {result.items.length === 0 ? (
        <div className="empty">没有找到用户。</div>
      ) : (
        <div className="table-wrap">
          <table className={styles.table}>
            <thead>
              <tr>
                <th>用户</th>
                <th>联系方式</th>
                <th>角色</th>
                <th>注册时间</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((u) => (
                <tr key={u.userId}>
                  <td>
                    <Link className={styles.cellTitle} href={`/admin/users/${u.userId}`}>
                      @{u.username}
                    </Link>
                    <div className={styles.muted}>{u.displayName}</div>
                    {u.bannedAt && (
                      <span className={manage.badge} data-status="banned">
                        已封禁
                      </span>
                    )}
                  </td>
                  <td>
                    <div>{u.official ? "系统账号" : u.email}</div>
                    <div className={styles.muted}>{u.phone ?? ""}</div>
                  </td>
                  <td>{u.roles.map((r) => r.name).join("、") || "—"}</td>
                  <td>{formatTime(u.joinedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={result.page} pages={pages} href={href} />
    </>
  );
}
