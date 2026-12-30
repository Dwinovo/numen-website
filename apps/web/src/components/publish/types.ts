import type { OwnResourceDetail } from "@numen/catalog";

/** 作者已有的一个资源，发布表单用它判断这次是不是新版本 */
export interface OwnSummary {
  kind: string;
  name: string;
  liveFileName: string | null;
  /** 最近一次提交的版本号，新版本要比它大 */
  version: string;
  /** 现在不能提交新版本的原因 */
  blocked: string | null;
}

/** 从「我的发布」点进来发新版本时的那个资源 */
export type Base = OwnResourceDetail;

/** 发布接口的返回 */
export interface PublishResult {
  resourceId: string;
  versionId: string;
  name: string;
  status: "published" | "pending_review";
}
