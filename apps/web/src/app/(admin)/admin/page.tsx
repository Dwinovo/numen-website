import { analyticsPermissions } from "@numen/analytics";
import { ClipboardCheck, Flag, Package, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { BreakdownCard } from "@/components/admin/dashboard/BreakdownCard";
import { KpiCard } from "@/components/admin/dashboard/KpiCard";
import { StatCard } from "@/components/admin/dashboard/StatCard";
import { TrendCard } from "@/components/admin/dashboard/TrendCard";
import { formatAgo, formatNumber } from "@/components/admin/labels";
import { PageHeader } from "@/components/admin/PageHeader";
import { SegmentedLinks } from "@/components/admin/SegmentedLinks";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { adminSectionsFor, permissionsOf } from "@/server/admin";
import { DASHBOARD_RANGES, loadDashboard, parseRange } from "@/server/dashboard";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "数据看板" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** 一个分区：标题，下面是一排排卡片 */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** 卡片里的一张小表：标题、去看全部的链接 */
function TableCard({
  title,
  description,
  href,
  children,
}: {
  title: string;
  description: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle className="text-sm">{title}</CardTitle>
        <CardDescription className="text-xs">{description}</CardDescription>
        {href && (
          <CardAction>
            <Link className="text-xs font-medium text-primary hover:underline" href={href}>
              查看全部 →
            </Link>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/**
 * 数据看板（/admin）：待处理的事、核心指标、各分区的走势和排行、内容和发版的概况。
 * 放哪些指标见 server/dashboard.ts；没有看板权限的人进 /admin 直接去他能看的第一个栏目
 */
export default async function AdminDashboardPage({ searchParams }: Props) {
  const viewer = await requireViewer("/admin");
  if (!(await permissionsOf(viewer.userId)).has(analyticsPermissions.dashboardView.key)) {
    const [first] = await adminSectionsFor(viewer.userId);
    redirect(first?.href ?? "/");
  }
  const sp = await searchParams;
  const range = parseRange(Array.isArray(sp.range) ? sp.range[0] : sp.range);
  const d = await loadDashboard(viewer, range);
  const now = Date.now();

  return (
    <>
      <PageHeader
        title="数据看板"
        description="日期按北京时间切分，今天的数实时累计；涨跌和上一个同样长的时间段比"
        actions={
          <SegmentedLinks
            label="时间范围"
            current={String(range)}
            items={DASHBOARD_RANGES.map((r) => ({
              value: String(r),
              label: `近 ${r} 天`,
              href: r === DASHBOARD_RANGES[0] ? "/admin" : `/admin?range=${r}`,
            }))}
          />
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {d.todo.reviews && (
          <StatCard
            label="待审核的版本"
            value={d.todo.reviews.open}
            icon={ClipboardCheck}
            attention={d.todo.reviews.open > 0}
            detail={
              d.todo.reviews.oldestSubmittedAt
                ? `${d.todo.reviews.flagged} 个需要重点看 · 最早的提交于 ${formatAgo(d.todo.reviews.oldestSubmittedAt, now)}`
                : "没有等待审核的版本"
            }
            href="/admin/reviews"
            action="去审核"
          />
        )}
        {d.todo.reports && (
          <StatCard
            label="待处理的举报"
            value={d.todo.reports.targets}
            icon={Flag}
            attention={d.todo.reports.targets > 0}
            detail={d.todo.reports.targets > 0 ? `共 ${d.todo.reports.reports} 条举报` : "没有待处理的举报"}
            href="/admin/reports"
            action="去处理"
          />
        )}
        {d.users && (
          <StatCard
            label="注册用户"
            value={d.users.total}
            icon={Users}
            detail={`其中 ${formatNumber(d.users.banned)} 人被封禁`}
            href="/admin/users"
            action="用户列表"
          />
        )}
        <StatCard
          label="公开的资源"
          value={d.kinds.reduce((sum, k) => sum + k.listed, 0)}
          icon={Package}
          detail={`共 ${formatNumber(d.kinds.reduce((sum, k) => sum + k.total, 0))} 个（含未公开、已下架）`}
          href="/admin/resources"
          action="资源列表"
        />
      </div>

      <section className="grid gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">核心指标 · 近 {range} 天</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {d.kpis.map((s) => (
            <KpiCard key={s.key} series={s} days={d.days} />
          ))}
        </div>
      </section>

      {d.sections.map((section) => (
        <Section key={section.title} title={section.title}>
          <div className="grid gap-4 lg:auto-cols-fr lg:grid-flow-col">
            {section.trends.map((t) => (
              <TrendCard key={t.title} title={t.title} description={t.description} series={t.series} days={d.days} />
            ))}
          </div>
          {section.breakdowns.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {section.breakdowns.map((b) => (
                <BreakdownCard key={b.title} title={b.title} views={b.views} />
              ))}
            </div>
          )}
        </Section>
      ))}

      <Section title="概况">
        <div className="grid gap-4 lg:grid-cols-2">
          <TableCard title="资源类型" description="所有时间的累计" href="/admin/resources">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>类型</TableHead>
                  <TableHead className="text-right">公开 / 全部</TableHead>
                  <TableHead className="text-right">下载</TableHead>
                  <TableHead className="text-right">点赞收藏</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.kinds.map((k) => (
                  <TableRow key={k.kind}>
                    <TableCell>{k.label}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(k.listed)} / {formatNumber(k.total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(k.downloads)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(k.likes)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>

          <TableCard title="下载最多的资源" description="所有时间的累计" href="/admin/resources?sort=downloads">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>资源</TableHead>
                  <TableHead className="text-right">下载</TableHead>
                  <TableHead className="text-right">点赞收藏</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.topResources.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="max-w-48">
                      <div className="truncate font-medium">{r.title}</div>
                      <div className="text-xs text-muted-foreground">{r.kind}</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(r.downloads)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(r.likes)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>

          <TableCard
            title="模组发版"
            description={`${d.releases.versions} 个版本号，覆盖 ${d.releases.mcVersions} 个 MC 版本，共 ${d.releases.releases} 次发布`}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>版本</TableHead>
                  <TableHead>MC</TableHead>
                  <TableHead className="text-right">发布于</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.releases.latest.map((r) => (
                  <TableRow key={`${r.label}-${r.mc}`}>
                    <TableCell className="font-medium">{r.label}</TableCell>
                    <TableCell>{r.mc}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatAgo(r.publishedAt, now)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>

          {d.recentActivity && (
            <TableCard title="最近的操作" description="操作日志里最新的几条" href="/admin/audit">
              <Table>
                <TableBody>
                  {d.recentActivity.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        <div className="font-medium">{e.label}</div>
                        {e.actor && <div className="text-xs text-muted-foreground">@{e.actor}</div>}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">{formatAgo(e.occurredAt, now)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableCard>
          )}
        </div>
      </Section>
    </>
  );
}
