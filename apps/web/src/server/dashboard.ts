import "server-only";
import { analyticsPermissions } from "@numen/analytics";
import { auditPermissions } from "@numen/audit";
import { catalogMetrics } from "@numen/catalog";
import { CONTENT_LABELS, REPORT_REASONS } from "@numen/composition/content";
import { EVENT_LABELS } from "@numen/composition/events";
import { siteMetrics } from "@numen/composition/metrics";
import { engagementMetrics } from "@numen/engagement";
import { identityMetrics, identityPermissions, type Viewer } from "@numen/identity";
import type { MetricDefinition } from "@numen/kernel";
import { moderationMetrics, moderationPermissions } from "@numen/moderation";
import { releasesMetrics } from "@numen/releases";
import { permissionsOf, usersByIds } from "./admin";
import { container } from "./container";
import { kindByKey } from "./kinds";
import { readerActor } from "./session";
import { DEVICE_LABELS, SECTION_LABELS } from "./site-analytics";

/**
 * 数据看板：放哪些指标、怎么分组，都写在下面几张表里；数据来自 analytics（按天的指标）和各模块自己的统计
 * （待审核、待处理举报、用户数……，各自按自己的权限检查）。加一张卡片只加一行，不用改页面。
 */

/** 看板可选的时间范围（天），第一个是默认 */
export const DASHBOARD_RANGES = [30, 7, 90] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export const parseRange = (value: string | undefined): DashboardRange =>
  DASHBOARD_RANGES.find((r) => String(r) === value) ?? DASHBOARD_RANGES[0];

/** 顶上一排的核心指标：总数、和上一个同样长的时间段比、每天的走势 */
const KPIS: readonly MetricDefinition[] = [
  siteMetrics.visitors,
  siteMetrics.pageviews,
  identityMetrics.registrations,
  catalogMetrics.downloads,
  releasesMetrics.downloads,
  catalogMetrics.publications,
];

const label = (labels: Readonly<Record<string, string>>) => (value: string) => labels[value] ?? value;
const reasonLabels = Object.fromEntries(REPORT_REASONS.map((r) => [r.key, r.label]));

interface TrendDefinition {
  title: string;
  description: string;
  /** 一张图最多三组（配色只验证了三色，见 admin.css） */
  metrics: readonly MetricDefinition[];
}

/** 按维度拆开的排行：value 是维度的值，label 把它换成给人看的名字 */
interface BreakdownView {
  /** 卡片里有几种拆法时，标签页上的名字 */
  tab: string;
  metric: MetricDefinition;
  dimension: string;
  label?: (value: string) => string;
}

/** 一张排行卡片：一种或几种拆法（几种时分标签页） */
interface BreakdownDefinition {
  title: string;
  views: readonly BreakdownView[];
}

/**
 * 看板的各个分区：上面一排走势图（并排、占满一行），下面一排按维度拆开的排行（每行三张）。
 * 排行凑成三的倍数，网格才是齐的
 */
const SECTIONS: readonly {
  title: string;
  trends: readonly TrendDefinition[];
  breakdowns: readonly BreakdownDefinition[];
}[] = [
  {
    title: "访问",
    trends: [
      { title: "访问", description: "每天的浏览量和访客数", metrics: [siteMetrics.pageviews, siteMetrics.visitors] },
    ],
    breakdowns: [
      {
        title: "热门栏目",
        views: [{ tab: "栏目", metric: siteMetrics.pageviews, dimension: "section", label: label(SECTION_LABELS) }],
      },
      { title: "外部来源", views: [{ tab: "来源", metric: siteMetrics.referrals, dimension: "source" }] },
      {
        title: "访客设备",
        views: [
          { tab: "类型", metric: siteMetrics.visitors, dimension: "device", label: label(DEVICE_LABELS) },
          { tab: "系统", metric: siteMetrics.visitors, dimension: "system", label: label(DEVICE_LABELS) },
          { tab: "浏览器", metric: siteMetrics.visitors, dimension: "browser", label: label(DEVICE_LABELS) },
        ],
      },
    ],
  },
  {
    title: "下载",
    trends: [
      {
        title: "下载",
        description: "每天的资源下载和模组下载",
        metrics: [catalogMetrics.downloads, releasesMetrics.downloads],
      },
    ],
    breakdowns: [
      { title: "模组下载 · MC 版本", views: [{ tab: "MC 版本", metric: releasesMetrics.downloads, dimension: "mc" }] },
      {
        title: "模组下载 · 加载器",
        views: [{ tab: "加载器", metric: releasesMetrics.downloads, dimension: "loader" }],
      },
      {
        title: "资源下载 · 类型",
        views: [
          { tab: "类型", metric: catalogMetrics.downloads, dimension: "kind", label: (v) => kindByKey(v)?.label ?? v },
        ],
      },
    ],
  },
  {
    title: "账号和内容",
    trends: [
      {
        title: "账号",
        description: "每天新注册和登录的人数",
        metrics: [identityMetrics.registrations, identityMetrics.signIns],
      },
      {
        title: "内容",
        description: "每天作者提交的版本和审核结果",
        metrics: [catalogMetrics.submissions, moderationMetrics.approvals, moderationMetrics.rejections],
      },
    ],
    breakdowns: [],
  },
  {
    title: "社区和审核",
    trends: [
      {
        title: "社区",
        description: "每天的评论、点赞收藏和举报",
        metrics: [engagementMetrics.comments, engagementMetrics.reactions, moderationMetrics.reports],
      },
    ],
    breakdowns: [
      {
        title: "审核拒绝",
        views: [
          {
            tab: "方式",
            metric: moderationMetrics.rejections,
            dimension: "by",
            label: label({ auto: "自动检查", manual: "人工审核" }),
          },
        ],
      },
      {
        title: "举报原因",
        views: [{ tab: "原因", metric: moderationMetrics.reports, dimension: "reason", label: label(reasonLabels) }],
      },
      {
        title: "举报对象",
        views: [{ tab: "对象", metric: moderationMetrics.reports, dimension: "type", label: label(CONTENT_LABELS) }],
      },
    ],
  },
];

const BREAKDOWN_LIMIT = 8;

export interface MetricSeries {
  key: string;
  label: string;
  description: string;
  /** 和 Dashboard.days 一一对应 */
  values: number[];
  total: number;
  /** 上一个同样长的时间段的合计 */
  previous: number;
}

export interface Dashboard {
  range: DashboardRange;
  days: string[];
  kpis: MetricSeries[];
  sections: {
    title: string;
    trends: { title: string; description: string; series: MetricSeries[] }[];
    breakdowns: {
      title: string;
      views: { tab: string; metric: string; rows: { label: string; count: number }[] }[];
    }[];
  }[];
  /** 待处理：没有对应权限的是 null */
  todo: {
    reviews: { open: number; flagged: number; oldestSubmittedAt: Date | null } | null;
    reports: { targets: number; reports: number } | null;
  };
  users: { total: number; banned: number } | null;
  kinds: { kind: string; label: string; total: number; listed: number; downloads: number; likes: number }[];
  topResources: { id: string; title: string; kind: string; downloads: number; likes: number }[];
  releases: Awaited<ReturnType<ReturnType<typeof container>["releases"]["overview"]>>;
  recentActivity:
    | {
        id: string;
        label: string;
        actor: string | null;
        occurredAt: Date;
      }[]
    | null;
}

/** 有权限才查，没有就是 null */
const when = <T>(allowed: boolean, load: () => Promise<T>): Promise<T | null> =>
  allowed ? load() : Promise.resolve(null);

export async function loadDashboard(viewer: Viewer, range: DashboardRange): Promise<Dashboard> {
  const { analytics, catalog, moderation, identity, releases, audit } = container();
  const actor = readerActor(viewer);
  const granted = await permissionsOf(viewer.userId);
  if (!granted.has(analyticsPermissions.dashboardView.key)) throw new Error("没有看数据看板的权限");

  const current = analytics.lastDays(range);
  const previous = analytics.previous(current);
  const keys = [
    ...new Set([...KPIS, ...SECTIONS.flatMap((s) => s.trends.flatMap((t) => t.metrics))].map((m) => m.key)),
  ];
  const views = SECTIONS.flatMap((s) => s.breakdowns.flatMap((b) => b.views));

  const [now, before, breakdowns, reviews, reports, users, kinds, top, releaseOverview, activity] = await Promise.all([
    analytics.daily(keys, current, actor),
    analytics.daily(keys, previous, actor),
    Promise.all(views.map((v) => analytics.breakdown(v.metric.key, v.dimension, current, actor, BREAKDOWN_LIMIT))),
    when(granted.has(moderationPermissions.reviewView.key), () => moderation.review.stats(actor)),
    when(granted.has(moderationPermissions.reportHandle.key), () => moderation.reports.stats(actor)),
    when(granted.has(identityPermissions.userView.key), () => identity.accounts.stats(actor)),
    catalog.stats(),
    catalog.listForAdmin({ sort: "downloads", pageSize: 6 }),
    releases.overview(6),
    when(granted.has(auditPermissions.logView.key), () => audit.query({ pageSize: 8 }, actor)),
  ]);

  const series = (metric: MetricDefinition): MetricSeries => {
    const at = now.find((s) => s.metric === metric.key)!;
    return {
      key: metric.key,
      label: metric.label,
      description: metric.description,
      values: at.values,
      total: at.total,
      previous: before.find((s) => s.metric === metric.key)!.total,
    };
  };
  const actors = activity ? await usersByIds(activity.items.map((e) => e.actorId)) : new Map();

  return {
    range,
    days: analytics.days(current),
    kpis: KPIS.map(series),
    sections: SECTIONS.map((section) => ({
      title: section.title,
      trends: section.trends.map((t) => ({
        title: t.title,
        description: t.description,
        series: t.metrics.map(series),
      })),
      breakdowns: section.breakdowns.map((b) => ({
        title: b.title,
        views: b.views.map((v) => ({
          tab: v.tab,
          metric: v.metric.label,
          rows: breakdowns[views.indexOf(v)]!.map((r) => ({
            label: r.value ? (v.label?.(r.value) ?? r.value) : "（未知）",
            count: r.count,
          })),
        })),
      })),
    })),
    todo: { reviews, reports },
    users,
    kinds: kinds
      .map((k) => ({ ...k, label: kindByKey(k.kind)?.label ?? k.kind }))
      .sort((a, b) => b.downloads - a.downloads),
    topResources: top.items.map((r) => ({
      id: r.id,
      title: r.title,
      kind: kindByKey(r.kind)?.label ?? r.kind,
      downloads: r.downloadCount,
      likes: r.likeCount,
    })),
    releases: releaseOverview,
    recentActivity: activity
      ? activity.items.map((e) => ({
          id: e.id,
          label: EVENT_LABELS[e.type] ?? e.type,
          actor: e.actorId ? (actors.get(e.actorId)?.username ?? null) : null,
          occurredAt: e.occurredAt,
        }))
      : null,
  };
}
