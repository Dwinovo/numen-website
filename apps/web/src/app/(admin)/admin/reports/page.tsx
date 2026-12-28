import { CONTENT_LABELS, REPORT_REASONS } from "@numen/composition/content";
import { contentKey } from "@numen/kernel";
import { moderationPermissions, type ReportFilter } from "@numen/moderation";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminAction } from "@/components/admin/AdminAction";
import { formatTime, REPORT_STATUS, REPORT_TONE } from "@/components/admin/labels";
import { ListPagination } from "@/components/admin/list/ListPagination";
import { listHref, oneOf, pageOf, type SearchParams } from "@/components/admin/list/params";
import { PageHeader } from "@/components/admin/PageHeader";
import { SegmentedLinks } from "@/components/admin/SegmentedLinks";
import { StatusBadge } from "@/components/admin/StatusBadge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/admin/ui/card";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { contentHrefs } from "@/server/content";

export const metadata: Metadata = { title: "举报" };

type Props = { searchParams: Promise<SearchParams> };
const PATH = "/admin/reports";
const FILTERS = [
  { value: "open", label: "待处理" },
  { value: "closed", label: "已处理" },
] as const satisfies readonly { value: ReportFilter; label: string }[];
const reasonLabel = new Map(REPORT_REASONS.map((r) => [r.key, r.label]));

/** 举报：同一条内容的举报合并成一组，一次处理（成立就下架，或者驳回） */
export default async function AdminReportsPage({ searchParams }: Props) {
  const { viewer, actor } = await requireSection(PATH);
  const sp = await searchParams;
  const filter: ReportFilter = oneOf(sp, "filter", ["open", "closed"]) ?? "open";
  const { moderation, contents, identity } = container();
  const result = await moderation.reports.queue({ filter, page: pageOf(sp) }, actor);
  const targets = result.items.map((g) => g.target);
  const [infos, hrefs, canTakeDown] = await Promise.all([
    Promise.all(targets.map(async (t) => [contentKey(t), await contents.info(t)] as const)).then((e) => new Map(e)),
    contentHrefs(targets),
    identity.authorization.can(viewer.userId, moderationPermissions.contentTakedown.key),
  ]);
  const users = await usersByIds([
    ...result.items.flatMap((g) => [g.handledBy, ...g.reports.map((r) => r.reporterId)]),
    ...[...infos.values()].map((i) => i?.ownerId ?? null),
  ]);
  const name = (id: string | null | undefined) => (id ? (users.get(id)?.username ?? "未知用户") : "系统");
  const current = { filter: filter === "open" ? undefined : filter };

  return (
    <>
      <PageHeader
        title="举报"
        description={
          filter === "open"
            ? `${result.total} 条内容等待处理，同一条内容的举报合并在一起${canTakeDown ? "" : "。你可以驳回；成立并下架需要管理员"}`
            : `共 ${result.total} 次处理`
        }
        actions={
          <SegmentedLinks
            label="筛选"
            current={filter}
            items={FILTERS.map((f) => ({
              ...f,
              href: listHref(PATH, {}, { filter: f.value === "open" ? undefined : f.value }),
            }))}
          />
        }
      />

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {filter === "open" ? "没有待处理的举报" : "还没有处理记录"}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {result.items.map((g) => {
            const key = contentKey(g.target);
            const info = infos.get(key);
            const link = hrefs.get(key);
            return (
              <Card key={`${key}:${g.handledAt?.toISOString() ?? "open"}`}>
                <CardHeader>
                  <CardDescription>
                    {CONTENT_LABELS[g.target.type] ?? g.target.type}
                    {info && ` · @${name(info.ownerId)}`}
                    {info && !info.visible && " · 现在不可见"}
                  </CardDescription>
                  <CardTitle className="leading-snug">
                    {info ? (
                      link ? (
                        <a className="hover:underline" href={link} target="_blank" rel="noreferrer">
                          {info.summary}
                        </a>
                      ) : (
                        info.summary
                      )
                    ) : (
                      "（内容已不存在）"
                    )}
                  </CardTitle>
                  <CardAction>
                    <StatusBadge tone={REPORT_TONE[g.status]}>{REPORT_STATUS[g.status]}</StatusBadge>
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <p className="text-sm">
                    <span className="font-medium">{g.count} 人举报</span>
                    <span className="text-muted-foreground">
                      {" · "}
                      {g.reasons.map((r) => `${reasonLabel.get(r.key) ?? r.key} ${r.count}`).join("、")} ·{" "}
                      {formatTime(g.firstReportedAt)} 起
                    </span>
                  </p>
                  <ul className="grid gap-2">
                    {g.reports.map((r) => (
                      <li key={r.id} className="rounded-lg bg-muted/60 px-3 py-2 text-sm">
                        <div className="flex flex-wrap gap-x-2">
                          <span className="font-medium">@{name(r.reporterId)}</span>
                          <span className="text-muted-foreground">
                            {reasonLabel.get(r.reason) ?? r.reason} · {formatTime(r.createdAt)}
                          </span>
                        </div>
                        {r.detail && <p className="mt-1">{r.detail}</p>}
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <CardFooter className="flex-wrap gap-2">
                  {g.status === "open" ? (
                    <>
                      {canTakeDown && (
                        <AdminAction
                          endpoint="/api/moderation/reports/resolve"
                          body={{ target: g.target, uphold: true }}
                          label="成立并下架"
                          tone="danger"
                          reason={{ label: "下架原因（会留在记录里）", required: true, field: "note" }}
                        />
                      )}
                      <AdminAction
                        endpoint="/api/moderation/reports/resolve"
                        body={{ target: g.target, uphold: false }}
                        label="驳回"
                        reason={{ label: "驳回说明（选填）", required: false, field: "note" }}
                      />
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {g.handledBy ? (
                        <Link className="hover:underline" href={`/admin/users/${g.handledBy}`}>
                          @{name(g.handledBy)}
                        </Link>
                      ) : (
                        "系统"
                      )}{" "}
                      于 {g.handledAt ? formatTime(g.handledAt) : ""} 处理{g.note ? `：${g.note}` : ""}
                    </p>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
      <ListPagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        href={(page) => listHref(PATH, current, { page: String(page) })}
      />
    </>
  );
}
