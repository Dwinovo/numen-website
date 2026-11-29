/**
 * catalog：资源类型注册（技能、人设、插件链接）、资源与版本的记录和查询、标签、下载。
 * 这是模块唯一的公开入口。
 */
import { type CatalogDeps, createCatalog } from "./catalog";

export type {
  Catalog,
  DownloadTarget,
  License,
  ListQuery,
  ListSort,
  ResourceCard,
  ResourceDetail,
  SubmitVersionInput,
  TagDefinition,
  VersionFileRecord,
  VersionSummary,
} from "./catalog";
export type { VersionPayload } from "./db/schema";
export { checkLinks } from "./kinds/links";
export { metaFromInput } from "./kinds/meta";
export { personaKind } from "./kinds/persona";
export { pluginKind } from "./kinds/plugin";
export { createKindRegistry, type KindRegistry } from "./kinds/registry";
export { skillKind } from "./kinds/skill";
export type {
  LinkKind,
  LinkPlatform,
  PackageInspection,
  PackageKind,
  PackageLimits,
  PublishInput,
  ResourceKind,
  ResourceLink,
  ResourceMeta,
  TextFile,
} from "./kinds/types";
export { normalizeResourceName } from "./names";

export type CatalogModuleDeps = CatalogDeps;

export function createCatalogModule(deps: CatalogModuleDeps) {
  return createCatalog(deps);
}

export type CatalogModule = ReturnType<typeof createCatalogModule>;
