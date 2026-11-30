/**
 * catalog 对外发布的事件。订阅方在组装入口里接线；payload 只放 ID 和字符串，会原样存进发件箱。
 */
export interface CatalogEvents {
  /** 提交了一个新版本。status 是提交后的状态：按审核策略直接公开，或者等审核 */
  "catalog.version_submitted": {
    versionId: string;
    resourceId: string;
    kind: string;
    authorId: string;
    name: string;
    version: string;
    title: string;
    status: "published" | "pending_review";
  };
  "catalog.version_published": {
    versionId: string;
    resourceId: string;
    kind: string;
    authorId: string;
    version: string;
  };
  "catalog.version_rejected": { versionId: string; resourceId: string; reason: string };
  /** 作者撤回了还在审核的版本 */
  "catalog.version_withdrawn": { versionId: string; resourceId: string };
}

/** 操作日志里显示的名称 */
export const catalogEventLabels: Record<keyof CatalogEvents, string> = {
  "catalog.version_submitted": "提交版本",
  "catalog.version_published": "版本公开",
  "catalog.version_rejected": "版本被拒",
  "catalog.version_withdrawn": "撤回版本",
};
