import type { CaseSummary, QueueFilter } from "@numen/moderation";
import type { Metadata } from "next";
import Link from "next/link";
import { CASE_STATUS, CASE_TONE, formatTime } from "@/components/admin/labels";
import { type Column, DataTable } from "@/components/admin/list/DataTable";
import { ListPagination } from "@/components/admin/list/ListPagination";
import { listHref, oneOf, pageOf, type SearchParams } from "@/components/admin/list/params";
import { PageHeader } from "@/components/admin/PageHeader";
import { SegmentedLinks } from "@/components/admin/SegmentedLinks";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";

export const metadata: Metadata = { title: "审核" };

type Props = { searchParams: Promise<SearchParams> };
const PATH = "/admin/reviews";
const FILTERS = [
  { value: "open", label: "待处理" },
  { value: "decided", label: "已处理" },
] as const satisfies readonly { value: QueueFilter; label: string }[];

/** 审核队列：待处理的先来先审，被自动检查标记的排在最前 */
export default async function ReviewsPage({ searchParams }: Props) {
  const { actor } = await requireSection(PATH);
  const sp = await searchParams;
  const filter: QueueFilter = oneOf(sp, "filter", ["open", "decided"]) ?? "open";
  const result = await container().moderation.review.queue({ filter, page: pageOf(sp) }, actor);
  const users = await usersByIds(result.items.flatMap((c) => [c.authorId, c.decidedBy]));
  const current = { filter: filter === "open" ? undefined : filter };

  const columns: Column<CaseSummary>[] = [
    {
      id: "resource",
      header: "资源",
      className: "max-w-96",
      cell: (c) => (
        <div className="grid gap-0.5">
          <Link className="truncate font-medium hover:underline" href={`${PATH}/${c.id}`}>
            {c.title}
          </Link>
          <span className="truncate text-xs text-muted-foreground">
            {kindByKey(c.kind)?.label ?? c.kind} · {c.name} · {c.version}
          </span>
        </div>
      ),
    },
    {
      id: "author",
      header: "作者",
      cell: (c) => {
        const author = users.get(c.authorId);
        return author ? (
          <Link className="hover:underline" href={`/admin/users/${c.authorId}`}>
            @{author.username}
          </Link>
        ) : (
          "—"
        );
      },
    },
    {
      id: "submitted",
      header: "提交于",
      cellClassName: "whitespace-nowrap text-muted-foreground",
      cell: (c) => formatTime(c.submittedAt),
    },
    {
      id: "status",
      header: "状态",
      cell: (c) => {
        const decider = c.decidedBy ? users.get(c.decidedBy) : undefined;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={CASE_TONE[c.status]}>{CASE_STATUS[c.status]}</StatusBadge>
            {c.flagged && <StatusBadge tone="warning">自动检查标记</StatusBadge>}
            {c.decidedAt && (
              <span className="w-full text-xs text-muted-foreground">
                {decider ? `@${decider.username}` : "自动"} · {formatTime(c.decidedAt)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "open",
      header: "",
      align: "right",
      cell: (c) => (
        <Link className="text-sm font-medium text-primary hover:underline" href={`${PATH}/${c.id}`}>
          {filter === "open" ? "去审核" : "查看"} →
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="审核"
        description={
          filter === "open"
            ? `${result.total} 个版本等待处理。被自动检查标记的排在最前，其余先来先审`
            : `共 ${result.total} 条处理记录`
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
      <DataTable
        columns={columns}
        rows={result.items}
        rowKey={(c) => c.id}
        empty={filter === "open" ? "没有待处理的版本" : "还没有处理记录"}
      />
      <ListPagination
        page={result.page}
        pageSize={result.pageSize}
        total={result.total}
        href={(page) => listHref(PATH, current, { page: String(page) })}
      />
    </>
  );
}
