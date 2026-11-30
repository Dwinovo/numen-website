import { EVENT_LABELS } from "@numen/composition/events";
import { isId } from "@numen/kernel";
import Link from "next/link";
import styles from "@/components/admin/admin.module.css";
import { formatTime } from "@/components/admin/labels";
import { Pagination } from "@/components/catalog/Pagination";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const MODULE_LABELS: Record<string, string> = {
  identity: "账号",
  catalog: "资源",
  moderation: "审核",
  engagement: "评论",
};
const EVENT_TYPES = Object.keys(EVENT_LABELS);
const MODULES = [...new Set(EVENT_TYPES.map((t) => t.split(".")[0]!))];

/** 操作日志：谁、从哪里、什么时候、做了什么。按模块或事件、操作人、IP、内容（如某个 ID）筛选 */
export default async function AdminAuditPage({ searchParams }: Props) {
  const { actor } = await requireSection("/admin/audit");
  const sp = await searchParams;
  const type = [...MODULES, ...EVENT_TYPES].find((t) => t === first(sp.type));
  const actorId = first(sp.actor);
  const q = first(sp.q)?.trim().slice(0, 64) || undefined;
  const ip = first(sp.ip)?.trim().slice(0, 64) || undefined;
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "", 10) || 1);
  const result = await container().audit.query(
    { type, actorId: actorId && isId(actorId) ? actorId : undefined, ip, q, page },
    actor,
  );
  const users = await usersByIds([...result.items.map((e) => e.actorId), actorId && isId(actorId) ? actorId : null]);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const params = {
    ...(type ? { type } : {}),
    ...(actorId ? { actor: actorId } : {}),
    ...(ip ? { ip } : {}),
    ...(q ? { q } : {}),
  };
  const href = (p: number) =>
    `/admin/audit?${new URLSearchParams({ ...params, ...(p > 1 ? { page: String(p) } : {}) })}`;
  const filteredActor = actorId ? users.get(actorId) : undefined;

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>操作日志</h1>
          <p className={styles.sub}>
            共 {result.total} 条
            {filteredActor && (
              <>
                {" · "}只看 @{filteredActor.username}（<Link href="/admin/audit">看全部</Link>）
              </>
            )}
            {ip && (
              <>
                {" · "}只看 IP {ip}（<Link href="/admin/audit">看全部</Link>）
              </>
            )}
          </p>
        </div>
        <search className={styles.toolbar}>
          <form action="/admin/audit">
            {actorId && <input type="hidden" name="actor" value={actorId} />}
            {ip && <input type="hidden" name="ip" value={ip} />}
            <select name="type" defaultValue={type ?? ""} aria-label="类型">
              <option value="">全部类型</option>
              {MODULES.map((m) => (
                <optgroup key={m} label={MODULE_LABELS[m] ?? m}>
                  <option value={m}>全部{MODULE_LABELS[m] ?? m}操作</option>
                  {EVENT_TYPES.filter((t) => t.startsWith(`${m}.`)).map((t) => (
                    <option key={t} value={t}>
                      {EVENT_LABELS[t]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <input type="search" name="q" defaultValue={q} placeholder="内容里的 ID 或文字" aria-label="搜索内容" />
            <button className="btn btn-sm" type="submit">
              筛选
            </button>
          </form>
        </search>
      </div>

      {result.items.length === 0 ? (
        <div className="empty">没有符合条件的记录。</div>
      ) : (
        <div className="table-wrap">
          <table className={styles.table}>
            <thead>
              <tr>
                <th>时间</th>
                <th>操作</th>
                <th>操作人</th>
                <th>内容</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((e) => {
                const who = e.actorId ? users.get(e.actorId) : undefined;
                return (
                  <tr key={e.id}>
                    <td>{formatTime(e.occurredAt)}</td>
                    <td>
                      {EVENT_LABELS[e.type] ?? e.type}
                      <div className={styles.muted}>{e.type}</div>
                    </td>
                    <td>
                      {e.actorId ? (
                        <Link href={`/admin/audit?actor=${e.actorId}`}>{who ? `@${who.username}` : e.actorId}</Link>
                      ) : (
                        "系统"
                      )}
                      {e.ip && (
                        <div className={styles.muted} title={e.userAgent ?? undefined}>
                          <Link href={`/admin/audit?ip=${encodeURIComponent(e.ip)}`}>{e.ip}</Link>
                          {e.port !== null && `:${e.port}`}
                        </div>
                      )}
                    </td>
                    <td>
                      <code className={styles.payload}>{JSON.stringify(e.payload)}</code>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={result.page} pages={pages} href={href} />
    </>
  );
}
