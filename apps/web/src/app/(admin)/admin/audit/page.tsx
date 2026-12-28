import type { AuditEntry } from "@numen/audit";
import { EVENT_LABELS } from "@numen/composition/events";
import { isId } from "@numen/kernel";
import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatTime } from "@/components/admin/labels";
import { type Column, DataTable } from "@/components/admin/list/DataTable";
import { ListPagination } from "@/components/admin/list/ListPagination";
import { ListToolbar } from "@/components/admin/list/ListToolbar";
import { listHref, oneOf, pageOf, param, type SearchParams } from "@/components/admin/list/params";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/admin/ui/badge";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";

export const metadata: Metadata = { title: "操作日志" };

type Props = { searchParams: Promise<SearchParams> };
const PATH = "/admin/audit";

/** 事件按模块分组；模块名取事件类型的第一段 */
const MODULE_LABELS: Record<string, string> = {
  identity: "账号",
  catalog: "资源",
  moderation: "审核",
  engagement: "评论",
  releases: "模组发版",
};
const EVENT_TYPES = Object.keys(EVENT_LABELS);
const MODULES = [...new Set(EVENT_TYPES.map((t) => t.split(".")[0]!))];
const moduleLabel = (m: string) => MODULE_LABELS[m] ?? m;

/** 操作日志：谁、从哪里、什么时候、做了什么。按模块或事件、操作人、IP、内容（如某个 ID）筛选 */
export default async function AdminAuditPage({ searchParams }: Props) {
  const { actor } = await requireSection(PATH);
  const sp = await searchParams;
  const type = oneOf(sp, "type", [...MODULES, ...EVENT_TYPES]);
  const rawActor = param(sp, "actor");
  const actorId = rawActor && isId(rawActor) ? rawActor : undefined;
  const ip = param(sp, "ip");
  const q = param(sp, "q");
  const result = await container().audit.query({ type, actorId, ip, q, page: pageOf(sp) }, actor);
  const users = await usersByIds([...result.items.map((e) => e.actorId), actorId ?? null]);
  const current = { type, actor: actorId, ip, q };
  const filteredActor = actorId ? users.get(actorId) : undefined;

  const columns: Column<AuditEntry>[] = [
    {
      id: "time",
      header: "时间",
      cellClassName: "whitespace-nowrap text-muted-foreground",
      cell: (e) => formatTime(e.occurredAt),
    },
    {
      id: "event",
      header: "操作",
      cell: (e) => (
        <div className="grid gap-0.5">
          <span className="font-medium">{EVENT_LABELS[e.type] ?? e.type}</span>
          <span className="font-mono text-xs text-muted-foreground">{e.type}</span>
        </div>
      ),
    },
    {
      id: "actor",
      header: "操作人",
      cell: (e) => {
        const who = e.actorId ? users.get(e.actorId) : undefined;
        return (
          <div className="grid gap-0.5">
            {e.actorId ? (
              <Link className="hover:underline" href={listHref(PATH, current, { actor: e.actorId })}>
                {who ? `@${who.username}` : e.actorId}
              </Link>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
            {e.ip && (
              <span className="font-mono text-xs text-muted-foreground" title={e.userAgent ?? undefined}>
                <Link className="hover:underline" href={listHref(PATH, current, { ip: e.ip })}>
                  {e.ip}
                </Link>
                {e.port !== null && `:${e.port}`}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "payload",
      header: "内容",
      className: "max-w-[28rem]",
      cell: (e) => (
        <details className="group">
          <summary className="cursor-pointer truncate font-mono text-xs text-muted-foreground group-open:hidden">
            {JSON.stringify(e.payload)}
          </summary>
          <pre className="max-h-80 overflow-auto rounded-md bg-muted p-2 font-mono text-xs whitespace-pre-wrap break-all">
            {JSON.stringify(e.payload, null, 2)}
          </pre>
        </details>
      ),
    },
  ];

  const chips = [
    filteredActor || actorId
      ? { label: `操作人 @${filteredActor?.username ?? actorId}`, clear: { actor: undefined } }
      : null,
    ip ? { label: `IP ${ip}`, clear: { ip: undefined } } : null,
  ].filter((c) => c !== null);

  return (
    <>
      <PageHeader
        title="操作日志"
        description="站上所有操作的原始记录：谁、从哪里、什么时候、做了什么。点操作人或 IP 只看他的"
      />
      <div className="flex flex-wrap items-center gap-2">
        <ListToolbar
          search={{ placeholder: "内容里的 ID 或文字" }}
          filters={[
            {
              name: "type",
              label: "操作",
              options: MODULES.flatMap((m) => [
                { value: m, label: `全部${moduleLabel(m)}操作`, group: moduleLabel(m) },
                ...EVENT_TYPES.filter((t) => t.startsWith(`${m}.`)).map((t) => ({
                  value: t,
                  label: EVENT_LABELS[t] ?? t,
                  group: moduleLabel(m),
                })),
              ]),
            },
          ]}
        />
        {chips.map((c) => (
          <Badge key={c.label} variant="secondary" asChild>
            <Link href={listHref(PATH, current, c.clear)} className="h-7 gap-1 px-2.5 text-xs">
              {c.label}
              <X className="size-3" />
            </Link>
          </Badge>
        ))}
      </div>
      <DataTable columns={columns} rows={result.items} rowKey={(e) => e.id} empty="没有符合条件的记录" />
      <ListPagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        href={(page) => listHref(PATH, current, { page: String(page) })}
      />
    </>
  );
}
