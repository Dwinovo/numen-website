/**
 * publishing：发布新资源和新版本。检查文件、打包、存进对象存储，再交给 catalog 记录；
 * 公开还是等审核由注入的审核策略决定。作者撤回审核中的版本也在这里。
 * 这是模块唯一的公开入口。
 */
export type { UploadedFile } from "./files";
export { publishingPermissions } from "./permissions";
export {
  createPublishing,
  type Publishing,
  type PublishingDeps,
  type PublishResult,
  type ReviewPolicy,
} from "./publishing";
