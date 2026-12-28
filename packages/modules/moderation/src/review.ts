import {
  type Actor,
  AppError,
  type ContentScanner,
  isId,
  newId,
  type ScanResult,
  type ScanText,
  SYSTEM_ACTOR,
} from "@numen/kernel";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { type Context, cleanReason, type Paged, pageOf } from "./context";
import { type caseStatus, reviewCase, reviewRecord, type verdicts } from "./db/schema";
import { moderationPermissions as perms } from "./permissions";

/**
 * 审核要看的一个版本。由 catalog 提供（它的 versionForReview 正好满足这个形状），
 * 这里只声明用得到的字段，审核模块不认识具体的资源类型。
 */
export interface ReviewMaterial {
  /** 还在等审核时是 pending_review */
  status: string;
  name: string;
  title: string;
  summary: string;
  notes: string;
  files: readonly { path: string; content: string }[];
  /** 交付内容；外链类资源有 links */
  payload: { delivery: string; links?: readonly { platform: string; url: string }[] };
}

export interface ReviewSource {
  versionForReview(versionId: string): Promise<ReviewMaterial | null>;
}

/** 一次提交：catalog 的 version_submitted 事件里就有这些 */
export interface Submission {
  versionId: string;
  resourceId: string;
  kind: string;
  authorId: string;
  name: string;
  version: string;
  title: string;
  submittedAt: Date;
}

export interface ReviewDeps {
  source: ReviewSource;
  /** 按顺序执行的自动检查（敏感词、内容安全、以后的 AI 审核）；全部通过后进人工审核 */
  scanners: readonly ContentScanner[];
  /** 免审的作者（现在是站点官方账号），提交后直接公开 */
  isExempt: (authorId: string) => Promise<boolean>;
}

export type CaseStatus = (typeof caseStatus)[number];
export type Verdict = (typeof verdicts)[number];

export interface CaseSummary {
  id: string;
  versionId: string;
  resourceId: string;
  kind: string;
  authorId: string;
  name: string;
  version: string;
  title: string;
  status: CaseStatus;
  flagged: boolean;
  submittedAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
  reason: string | null;
}

export interface ReviewRecord {
  step: string;
  /** 检查器的显示名；人工审核是「人工审核」 */
  label: string;
  verdict: Verdict;
  reasons: string[];
  actorId: string | null;
  createdAt: Date;
}

/** open：还没有结论的（自动检查中、等人工）；decided：有结论或已撤回 */
export type QueueFilter = "open" | "decided";

const OPEN: CaseStatus[] = ["screening", "pending"];
const HUMAN_STEP = "human";

/** 把一个版本拆成一段段文字交给检查器。不按资源类型区分：标题、简介、说明、每个文件、每个链接都检查 */
function textsOf(m: ReviewMaterial): ScanText[] {
  return [
    { source: "短名", text: m.name },
    { source: "显示名", text: m.title },
    { source: "简介", text: m.summary },
    { source: "更新说明", text: m.notes },
    ...m.files.map((f) => ({ source: f.path, text: f.content })),
    ...(m.payload.links ?? []).map((l) => ({ source: `${l.platform} 链接`, text: l.url })),
  ].filter((t) => t.text.trim() !== "");
}

/** 版本审核流水线：自动检查 → 人工审核 → 结论以事件交回 catalog */
export function createReview(ctx: Context, deps: ReviewDeps) {
  const { db, clock, emit, authorize } = ctx;
  const labels = new Map([...deps.scanners.map((s) => [s.key, s.label] as const), [HUMAN_STEP, "人工审核"]]);
  const caseNotFound = () => new AppError("not_found", "moderation.case_not_found", "审核记录不存在");

  async function recordScan(caseId: string, scanner: ContentScanner, result: ScanResult) {
    const values = { verdict: result.verdict, reasons: result.reasons, createdAt: clock.now() };
    await db
      .insert(reviewRecord)
      .values({ id: newId(), caseId, step: scanner.key, actorId: null, ...values })
      .onConflictDoUpdate({ target: [reviewRecord.caseId, reviewRecord.step], set: values });
  }

  return {
    /** 给发布流程用的审核策略：免审作者直接公开，其余进审核 */
    async policy(submission: { authorId: string }): Promise<"publish" | "review"> {
      return (await deps.isExempt(submission.authorId)) ? "publish" : "review";
    },

    /**
     * 开始审核一个新提交的版本：建审核记录，按顺序跑自动检查。
     * 有检查器拒绝就直接拒绝（原因给作者看）；否则进人工审核队列，被标记的排在显眼位置。
     * 由事件触发，可能重复收到：已经检查完的不再处理，检查到一半失败的从头再检查一遍。
     * 自动检查的结论算系统做出的。
     */
    async open(submission: Submission): Promise<void> {
      const material = await deps.source.versionForReview(submission.versionId);
      // 等事件送到时作者可能已经撤回了
      if (material?.status !== "pending_review") return;

      await db
        .insert(reviewCase)
        .values({
          id: newId(),
          versionId: submission.versionId,
          resourceId: submission.resourceId,
          kind: submission.kind,
          authorId: submission.authorId,
          name: submission.name,
          version: submission.version,
          title: submission.title,
          submittedAt: submission.submittedAt,
        })
        .onConflictDoNothing({ target: reviewCase.versionId });
      const [c] = await db.select().from(reviewCase).where(eq(reviewCase.versionId, submission.versionId));
      if (c?.status !== "screening") return;

      const texts = textsOf(material);
      const results: { scanner: ContentScanner; result: ScanResult }[] = [];
      for (const scanner of deps.scanners) {
        const result = await scanner.scan(texts);
        await recordScan(c.id, scanner, result);
        results.push({ scanner, result });
      }

      const rejected = results.filter((r) => r.result.verdict === "reject");
      await db.transaction(async (tx) => {
        const [locked] = await tx.select().from(reviewCase).where(eq(reviewCase.id, c.id)).for("update");
        // 自动检查期间审核员可能已经手动处理了
        if (locked?.status !== "screening") return;
        if (rejected.length > 0) {
          const reason = rejected.flatMap((r) => r.result.reasons.map((x) => `${r.scanner.label}：${x}`)).join("；");
          await tx
            .update(reviewCase)
            .set({ status: "rejected", reason, decidedAt: clock.now() })
            .where(eq(reviewCase.id, c.id));
          await emit(tx, SYSTEM_ACTOR, {
            type: "moderation.version_rejected",
            payload: { caseId: c.id, versionId: c.versionId, resourceId: c.resourceId, reason, automatic: true },
          });
        } else {
          const flagged = results.some((r) => r.result.verdict === "flag");
          await tx.update(reviewCase).set({ status: "pending", flagged }).where(eq(reviewCase.id, c.id));
        }
      });
    },

    /** 作者撤回了版本：还没结论的审核关掉。重复调用不报错。 */
    async withdraw(versionId: string): Promise<void> {
      await db
        .update(reviewCase)
        .set({ status: "withdrawn", decidedAt: clock.now() })
        .where(and(eq(reviewCase.versionId, versionId), inArray(reviewCase.status, OPEN)));
    },

    /** 人工审核：通过，或者拒绝（必须写原因，作者能看到）。 */
    async decide(input: { caseId: string; approve: boolean; reason: string }, actor: Actor): Promise<void> {
      await authorize(actor, perms.reviewDecide.key);
      if (!isId(input.caseId)) throw caseNotFound();
      const reason = cleanReason(input.reason, !input.approve);
      await db.transaction(async (tx) => {
        const [c] = await tx.select().from(reviewCase).where(eq(reviewCase.id, input.caseId)).for("update");
        if (!c) throw caseNotFound();
        if (!OPEN.includes(c.status)) {
          throw new AppError("conflict", "moderation.case_closed", "这个版本已经处理过了，刷新看看结果");
        }
        const now = clock.now();
        await tx
          .update(reviewCase)
          .set({
            status: input.approve ? "approved" : "rejected",
            decidedAt: now,
            decidedBy: actor.userId,
            reason: reason || null,
          })
          .where(eq(reviewCase.id, c.id));
        await tx.insert(reviewRecord).values({
          id: newId(),
          caseId: c.id,
          step: HUMAN_STEP,
          verdict: input.approve ? "pass" : "reject",
          reasons: reason ? [reason] : [],
          actorId: actor.userId,
          createdAt: now,
        });
        const ids = { caseId: c.id, versionId: c.versionId, resourceId: c.resourceId };
        await emit(
          tx,
          actor,
          input.approve
            ? { type: "moderation.version_approved", payload: ids }
            : { type: "moderation.version_rejected", payload: { ...ids, reason, automatic: false } },
        );
      });
    },

    /** 审核队列。待处理的按提交时间先来先审，被标记的排前面；已处理的最近的在前。 */
    async queue(
      query: { filter: QueueFilter; page?: number | undefined; pageSize?: number | undefined },
      actor: Actor,
    ): Promise<Paged<CaseSummary>> {
      await authorize(actor, perms.reviewView.key);
      const { page, pageSize, offset } = pageOf(query);
      const open = query.filter === "open";
      const where = open ? inArray(reviewCase.status, OPEN) : sql`${reviewCase.status} not in ('screening', 'pending')`;
      const order = open
        ? [desc(reviewCase.flagged), asc(reviewCase.submittedAt)]
        : [desc(reviewCase.decidedAt), desc(reviewCase.submittedAt)];
      const [items, [totalRow]] = await Promise.all([
        db
          .select({
            id: reviewCase.id,
            versionId: reviewCase.versionId,
            resourceId: reviewCase.resourceId,
            kind: reviewCase.kind,
            authorId: reviewCase.authorId,
            name: reviewCase.name,
            version: reviewCase.version,
            title: reviewCase.title,
            status: reviewCase.status,
            flagged: reviewCase.flagged,
            submittedAt: reviewCase.submittedAt,
            decidedAt: reviewCase.decidedAt,
            decidedBy: reviewCase.decidedBy,
            reason: reviewCase.reason,
          })
          .from(reviewCase)
          .where(where)
          .orderBy(...order, asc(reviewCase.id))
          .limit(pageSize)
          .offset(offset),
        db.select({ total: count() }).from(reviewCase).where(where),
      ]);
      return { items, total: totalRow?.total ?? 0, page, pageSize };
    },

    /** 数据看板：还有多少待审核、其中被自动检查标记的、最早的一条等了多久 */
    async stats(actor: Actor): Promise<{ open: number; flagged: number; oldestSubmittedAt: Date | null }> {
      await authorize(actor, perms.reviewView.key);
      const [row] = await db
        .select({
          open: count(),
          flagged: sql<number>`count(*) filter (where ${reviewCase.flagged})`,
          oldest: sql<string | null>`min(${reviewCase.submittedAt})`,
        })
        .from(reviewCase)
        .where(inArray(reviewCase.status, OPEN));
      return {
        open: row?.open ?? 0,
        flagged: Number(row?.flagged ?? 0),
        oldestSubmittedAt: row?.oldest ? new Date(row.oldest) : null,
      };
    },

    /** 一条审核：提交快照和每一步的结论。版本内容由调用方向 catalog 取 */
    async detail(caseId: string, actor: Actor): Promise<{ case: CaseSummary; records: ReviewRecord[] } | null> {
      await authorize(actor, perms.reviewView.key);
      if (!isId(caseId)) return null;
      const [c] = await db.select().from(reviewCase).where(eq(reviewCase.id, caseId));
      if (!c) return null;
      const records = await db
        .select()
        .from(reviewRecord)
        .where(eq(reviewRecord.caseId, c.id))
        .orderBy(asc(reviewRecord.createdAt));
      const { createdAt: _c, updatedAt: _u, ...summary } = c;
      return {
        case: summary,
        records: records.map((r) => ({
          step: r.step,
          label: labels.get(r.step) ?? r.step,
          verdict: r.verdict,
          reasons: r.reasons,
          actorId: r.actorId,
          createdAt: r.createdAt,
        })),
      };
    },
  };
}

export type Review = ReturnType<typeof createReview>;
