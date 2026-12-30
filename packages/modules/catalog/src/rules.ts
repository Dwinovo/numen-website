/**
 * 发布规则：资源类型的声明和检查、文件包的通用检查、元信息、版本号。
 * 全是纯函数和静态声明，不碰数据库、不用 Node 专有的 API：发布表单在浏览器里用它即时检查，
 * 服务器提交时跑的是同一份代码（catalog、publishing 经 src/index.ts 再导出）。
 * 这里不能 import catalog.ts 或数据库相关的文件，否则会被打进浏览器的包里。
 */
export { checkLinkDraft, checkPackageDraft, type LinkDraftCheck, type PackageDraftCheck } from "./kinds/draft";
export { checkLinks } from "./kinds/links";
export { metaFromInput } from "./kinds/meta";
export { checkManifest, checkPackageFiles, type FileEntry, markdownStem } from "./kinds/package";
export { personaKind } from "./kinds/persona";
export { pluginKind } from "./kinds/plugin";
export { createKindRegistry, type KindRegistry } from "./kinds/registry";
export { skillKind } from "./kinds/skill";
export {
  type FieldRule,
  type LinkKind,
  type LinkPlatform,
  type PackageFile,
  type PackageInspection,
  type PackageKind,
  type PackageLimits,
  type Problem,
  type ProblemField,
  type PublishInput,
  problem,
  type ResourceKind,
  type ResourceLink,
  type ResourceMeta,
  type TextFile,
} from "./kinds/types";
export { isValidResourceName, normalizeResourceName, SUMMARY_MAX, TITLE_MAX } from "./names";
export { compareVersions, isValidVersion, nextVersions, type VersionBump } from "./semver";
export { checkVersion, type License } from "./submission";
