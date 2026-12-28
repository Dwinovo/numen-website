/**
 * engagement：评论和互动（点赞、收藏）。都挂在任意一种登记过的内容下；评论自己也是一种内容。
 * 这是模块唯一的公开入口。
 */
import { type CommentsDeps, createComments } from "./comments";
import { createReactions, type ReactionKind } from "./reactions";

export type { CommentThread, CommentView } from "./comments";
export { outbox as engagementOutbox } from "./db/schema";
export { type EngagementEvents, engagementEventLabels } from "./events";
export { engagementMetrics } from "./metrics";
export { engagementPermissions } from "./permissions";
export type { ReactedPage, ReactionKind, ReactionState } from "./reactions";

export interface EngagementDeps extends CommentsDeps {
  /** 有哪些互动、各自能对哪些内容类型做（如 like → resource） */
  reactionKinds: Readonly<Record<string, ReactionKind>>;
}

export function createEngagement(deps: EngagementDeps) {
  return {
    comments: createComments(deps),
    reactions: createReactions({ ...deps, kinds: deps.reactionKinds }),
  };
}

export type Engagement = ReturnType<typeof createEngagement>;
