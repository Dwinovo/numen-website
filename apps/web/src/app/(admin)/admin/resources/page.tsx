import { ADMIN_SORTS, type ResourceAdminRow, type ResourceStatus } from "@numen/catalog";
import { CONTENT_TYPES } from "@numen/composition/content";
import { contentKey } from "@numen/kernel";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminAction } from "@/components/admin/AdminAction";
import { formatNumber, formatTime } from "@/components/admin/labels";
import { type Column, DataTable } from "@/components/admin/list/DataTable";
import { ListPagination } from "@/components/admin/list/ListPagination";
import { ListToolbar } from "@/components/admin/list/ListToolbar";
import { listHref, oneOf, pageOf, param, type SearchParams } from "@/components/admin/list/params";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { RESOURCE_STATUS, RESOURCE_TONE } from "@/components/catalog/status";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { allKinds, kindByKey } from "@/server/kinds";

export const metadata: Metadata = { title: "资源" };

type Props = { searchParams: Promise<SearchParams> };
const PATH = "/admin/resources";
const STATUSES = Object.keys(RESOURCE_STATUS) as ResourceStatus[];
const KINDS = allKinds().map((k) => k.key);
/** 资源在下架、举报这些流程里的引用 */
const asContent = (r: { id: string }) => ({ type: CONTENT_TYPES.resource, id: r.id });

/** 资源管理：所有状态的资源，按类型、状态筛选，按更新、创建、下载、点赞排序；下架和恢复都要写原因，留有记录 */
export default async function AdminResourcesPage({ searchParams }: Props) {
  const { actor } = await requireSection(PATH);
  const sp = await searchParams;
  const query = {
    q: param(sp, "q"),
    kind: oneOf(sp, "kind", KINDS),
    status: oneOf(sp, "status", STATUSES),
    sort: oneOf(sp, "sort", ADMIN_SORTS),
    page: pageOf(sp),
  };
  const { catalog, moderation } = container();
  const result = await catalog.listForAdmin(query);
  const [users, sanctions] = await Promise.all([
    usersByIds(result.items.map((r) => r.authorId)),
    moderation.sanctions.history(result.items.map(asContent), actor),
  ]);
  const current = { q: query.q, kind: query.kind, status: query.status, sort: query.sort, page: String(query.page) };

  const columns: Column<ResourceAdminRow>[] = [
    {
      id: "resource",
      header: "资源",
      className: "max-w-80",
      cell: (r) => {
        const kind = kindByKey(r.kind);
        const author = users.get(r.authorId);
        const publicHref =
          kind && author && r.status === "listed" && !r.authorHidden
            ? `/${kind.pathSegment}/${encodeURIComponent(author.username)}/${encodeURIComponent(r.name)}`
            : null;
        return (
          <div className="grid gap-0.5">
            {publicHref ? (
              <a className="truncate font-medium hover:underline" href={publicHref} target="_blank" rel="noreferrer">
                {r.title}
              </a>
            ) : (
              <span className="truncate font-medium">{r.title}</span>
            )}
            <span className="truncate text-xs text-muted-foreground">
              {kind?.label ?? r.kind} · {r.name} · {r.version ?? "没有公开的版本"}
            </span>
          </div>
        );
      },
    },
    {
      id: "author",
      header: "作者",
      cell: (r) => {
        const author = users.get(r.authorId);
        return (
          <div className="grid gap-0.5">
            {author ? (
              <Link className="hover:underline" href={`/admin/users/${r.authorId}`}>
                @{author.username}
              </Link>
            ) : (
              "—"
            )}
            {r.authorHidden && <span className="text-xs text-destructive">作者被封禁，已隐藏</span>}
          </div>
        );
      },
    },
    {
      id: "status",
      header: "状态",
      className: "max-w-64",
      cell: (r) => {
        const last = sanctions.get(contentKey(asContent(r)))?.[0];
        return (
          <div className="grid gap-1">
            <StatusBadge tone={RESOURCE_TONE[r.status]}>{RESOURCE_STATUS[r.status]}</StatusBadge>
            {last && (
              <span className="truncate text-xs text-muted-foreground" title={last.reason}>
                {last.action === "takedown" ? "下架" : "恢复"}于 {formatTime(last.createdAt)}：{last.reason}
              </span>
            )}
          </div>
        );
      },
    },
    { id: "downloads", header: "下载", sort: "downloads", align: "right", cell: (r) => formatNumber(r.downloadCount) },
    { id: "likes", header: "点赞收藏", sort: "likes", align: "right", cell: (r) => formatNumber(r.likeCount) },
    {
      id: "updated",
      header: "更新于",
      sort: "updated",
      cellClassName: "whitespace-nowrap text-muted-foreground",
      cell: (r) => formatTime(r.updatedAt),
    },
    {
      id: "created",
      header: "创建于",
      sort: "created",
      cellClassName: "whitespace-nowrap text-muted-foreground",
      cell: (r) => formatTime(r.createdAt),
    },
    {
      id: "actions",
      header: "操作",
      align: "right",
      cell: (r) =>
        r.status === "taken_down" ? (
          <AdminAction
            endpoint="/api/moderation/sanctions"
            body={{ target: asContent(r), action: "restore" }}
            label="恢复"
            reason={{ label: "恢复原因（会留在记录里）", required: true }}
          />
        ) : (
          <AdminAction
            endpoint="/api/moderation/sanctions"
            body={{ target: asContent(r), action: "takedown" }}
            label="下架"
            tone="danger"
            confirm={`下架「${r.title}」以后，它不再公开。`}
            reason={{ label: "下架原因（会留在记录里）", placeholder: "比如：收到侵权投诉", required: true }}
          />
        ),
    },
  ];

  return (
    <>
      <PageHeader title="资源" description="站上所有资源，含未公开和已下架的。下架和恢复都要写原因，记进操作日志" />
      <ListToolbar
        search={{ placeholder: "搜索短名、标题、简介" }}
        filters={[
          { name: "kind", label: "类型", options: allKinds().map((k) => ({ value: k.key, label: k.label })) },
          { name: "status", label: "状态", options: STATUSES.map((s) => ({ value: s, label: RESOURCE_STATUS[s] })) },
        ]}
      />
      <DataTable
        columns={columns}
        rows={result.items}
        rowKey={(r) => r.id}
        sort={{ current: query.sort ?? "updated", href: (sort) => listHref(PATH, current, { sort }) }}
        empty="没有符合条件的资源"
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
