/**
 * catalog：资源类型注册（技能、人设、插件链接）、资源与版本的记录和查询、下载。
 * 这是模块的公开入口；其中的发布规则（纯函数）另有 @numen/catalog/rules，给浏览器用。
 */
import { type CatalogDeps, createCatalog } from "./catalog";

export type {
  AdminListQuery,
  AdminSort,
  AuthorStats,
  Catalog,
  DownloadTarget,
  KindStats,
  ListQuery,
  ListSort,
  OwnResource,
  OwnResourceDetail,
  Page,
  ResourceAdminRow,
  ResourceCard,
  ResourceDetail,
  ResourceRef,
  ResourceStatus,
  SubmitVersionInput,
  VersionFileRecord,
  VersionForReview,
  VersionStatus,
  VersionSummary,
} from "./catalog";
export { ADMIN_SORTS } from "./catalog";
export { outbox as catalogOutbox, type VersionPayload } from "./db/schema";
export { type CatalogEvents, catalogEventLabels } from "./events";
export { catalogMetrics } from "./metrics";
// 发布规则（纯函数）：浏览器从 @numen/catalog/rules 直接引用，服务器这边经这里
export * from "./rules";

export type CatalogModuleDeps = CatalogDeps;

export function createCatalogModule(deps: CatalogModuleDeps) {
  return createCatalog(deps);
}

export type CatalogModule = ReturnType<typeof createCatalogModule>;
