/**
 * engagement：评论（以后加点赞、收藏）。评论可以挂在任意一种登记过的内容下，自己也是一种内容。
 * 这是模块唯一的公开入口。
 */
import { type CommentsDeps, createComments } from "./comments";

export type { CommentThread, CommentView } from "./comments";
export { outbox as engagementOutbox } from "./db/schema";
export { type EngagementEvents, engagementEventLabels } from "./events";
export { engagementPermissions } from "./permissions";

export type EngagementDeps = CommentsDeps;

export function createEngagement(deps: EngagementDeps) {
  return { comments: createComments(deps) };
}

export type Engagement = ReturnType<typeof createEngagement>;
