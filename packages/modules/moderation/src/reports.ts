import { uniqueViolation } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type ContentDirectory,
  type ContentRef,
  isId,
  newId,
  type RateLimiter,
} from "@numen/kernel";
import { and, asc, count, desc, eq, inArray, max, min, ne, or, type SQL, sql } from "drizzle-orm";
import { type Context, cleanReason, type Paged, pageOf } from "./context";
import { report, type reportStatus } from "./db/schema";
import { moderationPermissions as perms } from "./permissions";
import type { Sanctions } from "./sanctions";

/** 举报原因的一个选项。有哪些选项由组装入口配置，这里不写死 */
export interface ReportReason {
  key: string;
  label: string;
}

export interface ReportsDeps {
  contents: ContentDirectory;
  reasons: readonly ReportReason[];
  rateLimiter: RateLimiter;
}

export type ReportStatus = (typeof reportStatus)[number];

export interface ReportEntry {
  id: string;
  reporterId: string;
  reason: string;
  detail: string;
  createdAt: Date;
}

/** 同一条内容的举报合并成一组：待处理的按内容合并，处理过的按「哪一次处理」合并 */
export interface ReportGroup {
  target: ContentRef;
  status: ReportStatus;
  count: number;
  /** 每种原因各有几条，多的在前 */
  reasons: { key: string; count: number }[];
  firstReportedAt: Date;
  lastReportedAt: Date;
  handledBy: string | null;
  handledAt: Date | null;
  note: string | null;
  reports: ReportEntry[];
}

export type ReportFilter = "open" | "closed";

const DETAIL_MAX = 500;
/** 每人每小时最多举报几次 */
const REPORT_LIMIT = { limit: 20, windowSeconds: 3600 };

/** 一组内容的条件：(类型 = A 且 ID 属于 [...]) 或 (类型 = B 且 ...) */
function targetsWhere(targets: readonly ContentRef[]): SQL | undefined {
  const types = [...new Set(targets.map((t) => t.type))];
  return or(
    ...types.map((type) =>
      and(
        eq(report.targetType, type),
        inArray(
          report.targetId,
          targets.filter((t) => t.type === type).map((t) => t.id),
        ),
      ),
    ),
  );
}

/** 举报：用户举报任意一种内容，审核员合并处理，成立的直接下架 */
export function createReports(ctx: Context, sanctions: Sanctions, deps: ReportsDeps) {
  const { db, clock, emit, authorize } = ctx;
  const reasonKeys = new Set(deps.reasons.map((r) => r.key));

  return {
    reasons: deps.reasons,

    /** 举报一条内容。只能举报别人的、现在看得见的内容；同一条内容在处理完之前只能举报一次 */
    async create(input: { target: ContentRef; reason: string; detail?: string }, actor: Actor): Promise<void> {
      if (actor.userId === null) throw new Error("举报要指明是谁");
      await authorize(actor, perms.reportCreate.key);
      if (!reasonKeys.has(input.reason)) throw new AppError("invalid", "moderation.report_reason", "请选择举报原因");
      const detail = (input.detail ?? "").trim();
      if (detail.length > DETAIL_MAX) {
        throw new AppError("invalid", "moderation.report_detail_too_long", `补充说明不能超过 ${DETAIL_MAX} 个字`);
      }
      const info = isId(input.target.id) ? await deps.contents.info(input.target) : null;
      if (!info?.visible) throw new AppError("not_found", "moderation.content_not_found", "内容不存在或已被处理");
      if (info.ownerId === actor.userId) {
        throw new AppError("invalid", "moderation.report_own", "不能举报自己发布的内容");
      }
      const limit = await deps.rateLimiter.consume(`moderation:report:${actor.userId}`, REPORT_LIMIT);
      if (!limit.allowed) {
        throw new AppError("rate_limited", "moderation.report_rate_limited", "举报太频繁，请稍后再试", {
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }

      const id = newId();
      const target = { type: input.target.type, id: input.target.id };
      try {
        await db.transaction(async (tx) => {
          await tx.insert(report).values({
            id,
            targetType: target.type,
            targetId: target.id,
            reporterId: actor.userId!,
            reason: input.reason,
            detail,
            createdAt: clock.now(),
          });
          await emit(tx, actor, {
            type: "moderation.content_reported",
            payload: { reportId: id, target, reason: input.reason },
          });
        });
      } catch (error) {
        if (uniqueViolation(error)) {
          throw new AppError("conflict", "moderation.report_duplicate", "你已经举报过这条内容，我们会尽快处理");
        }
        throw error;
      }
    },

    /** 数据看板：还没处理的举报，被举报的内容有几个、一共几条举报 */
    async stats(actor: Actor): Promise<{ targets: number; reports: number }> {
      await authorize(actor, perms.reportHandle.key);
      const [row] = await db
        .select({
          targets: sql<number>`count(distinct (${report.targetType}, ${report.targetId}))`,
          reports: count(),
        })
        .from(report)
        .where(eq(report.status, "open"));
      return { targets: Number(row?.targets ?? 0), reports: row?.reports ?? 0 };
    },

    /** 举报队列。待处理的：被举报次数多的、等得久的在前；处理过的：最近处理的在前 */
    async queue(
      query: { filter: ReportFilter; page?: number | undefined; pageSize?: number | undefined },
      actor: Actor,
    ): Promise<Paged<ReportGroup>> {
      await authorize(actor, perms.reportHandle.key);
      const { page, pageSize, offset } = pageOf(query);
      const open = query.filter === "open";
      const where = open ? eq(report.status, "open") : ne(report.status, "open");
      const groupColumns = open
        ? [report.targetType, report.targetId]
        : [report.targetType, report.targetId, report.status, report.handledBy, report.handledAt, report.note];

      const [groups, [totalRow]] = await Promise.all([
        db
          .select({
            targetType: report.targetType,
            targetId: report.targetId,
            status: open ? sql<ReportStatus>`'open'` : report.status,
            handledBy: open ? sql<string | null>`null` : report.handledBy,
            handledAt: open ? sql<Date | null>`null` : report.handledAt,
            note: open ? sql<string | null>`null` : report.note,
            count: count(),
            firstReportedAt: min(report.createdAt),
            lastReportedAt: max(report.createdAt),
          })
          .from(report)
          .where(where)
          .groupBy(...groupColumns)
          .orderBy(...(open ? [desc(count()), asc(min(report.createdAt))] : [desc(report.handledAt)]))
          .limit(pageSize)
          .offset(offset),
        db
          .select({ total: sql<number>`count(distinct (${sql.join(groupColumns, sql`, `)}))`.mapWith(Number) })
          .from(report)
          .where(where),
      ]);

      const targets = groups.map((g) => ({ type: g.targetType, id: g.targetId }));
      const rows =
        targets.length === 0
          ? []
          : await db
              .select()
              .from(report)
              .where(and(where, targetsWhere(targets)))
              .orderBy(desc(report.createdAt));

      const items = groups.map((g): ReportGroup => {
        const reports = rows.filter(
          (r) =>
            r.targetType === g.targetType &&
            r.targetId === g.targetId &&
            (open || r.handledAt?.getTime() === g.handledAt?.getTime()),
        );
        const tally = new Map<string, number>();
        for (const r of reports) tally.set(r.reason, (tally.get(r.reason) ?? 0) + 1);
        return {
          target: { type: g.targetType, id: g.targetId },
          status: g.status,
          count: g.count,
          reasons: [...tally].map(([key, n]) => ({ key, count: n })).sort((a, b) => b.count - a.count),
          firstReportedAt: g.firstReportedAt!,
          lastReportedAt: g.lastReportedAt!,
          handledBy: g.handledBy,
          handledAt: g.handledAt,
          note: g.note,
          reports: reports.map(({ id, reporterId, reason, detail, createdAt }) => ({
            id,
            reporterId,
            reason,
            detail,
            createdAt,
          })),
        };
      });
      return { items, total: totalRow?.total ?? 0, page, pageSize };
    },

    /**
     * 处理一条内容的全部待处理举报：成立就下架这条内容（要有下架权限，说明就是下架原因），
     * 不成立就驳回。举报状态和下架记录在同一个事务里提交。
     */
    async resolve(input: { target: ContentRef; uphold: boolean; note: string }, actor: Actor): Promise<void> {
      await authorize(actor, perms.reportHandle.key);
      if (input.uphold) await authorize(actor, perms.contentTakedown.key);
      const note = cleanReason(input.note, input.uphold);
      if (input.uphold) await sanctions.assertExists(input.target);
      const target = { type: input.target.type, id: input.target.id };
      await db.transaction(async (tx) => {
        const handled = await tx
          .update(report)
          .set({
            status: input.uphold ? "upheld" : "dismissed",
            handledBy: actor.userId,
            handledAt: clock.now(),
            note: note || null,
          })
          .where(and(eq(report.status, "open"), targetsWhere([target])))
          .returning({ id: report.id });
        if (handled.length === 0) {
          throw new AppError("conflict", "moderation.reports_handled", "这条内容的举报已经处理过了，刷新看看");
        }
        if (input.uphold) await sanctions.applyInTx(tx, target, "takedown", note, actor);
        await emit(tx, actor, {
          type: "moderation.reports_resolved",
          payload: { target, upheld: input.uphold, count: handled.length },
        });
      });
    },
  };
}

export type Reports = ReturnType<typeof createReports>;
