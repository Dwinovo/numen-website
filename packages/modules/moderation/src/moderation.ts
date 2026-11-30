import type { Db } from "@numen/db-kit";
import type { Authorizer, Clock, ContentDirectory } from "@numen/kernel";
import { createContext } from "./context";
import { createReports, type ReportsDeps } from "./reports";
import { createReview, type ReviewDeps } from "./review";
import { createSanctions } from "./sanctions";

export interface ModerationDeps extends ReviewDeps, Omit<ReportsDeps, "contents"> {
  db: Db;
  authz: Authorizer;
  /** 站上所有种类的内容（资源、评论……），下架和举报都经由它，不认识具体是哪种 */
  contents: ContentDirectory;
  clock?: Clock;
}

/**
 * moderation 由三部分组成：版本审核流水线（review）、下架与恢复（sanctions）、举报（reports）。
 * 三部分共用发事件和检查权限，各自独立。
 */
export function createModeration(deps: ModerationDeps) {
  const ctx = createContext(deps);
  const sanctions = createSanctions(ctx, deps.contents);
  return {
    review: createReview(ctx, deps),
    sanctions: { takeDown: sanctions.takeDown, restore: sanctions.restore, history: sanctions.history },
    reports: createReports(ctx, sanctions, {
      contents: deps.contents,
      reasons: deps.reasons,
      rateLimiter: deps.rateLimiter,
    }),
  };
}

export type Moderation = ReturnType<typeof createModeration>;
