import { defineMetrics } from "@numen/kernel";
import type { CatalogEvents } from "./events";

/** catalog 的统计指标（kernel 的 defineMetrics），数据看板显示。维度 kind 是资源类型 */
export const catalogMetrics = defineMetrics<CatalogEvents>()({
  submissions: {
    key: "catalog.submissions",
    label: "提交版本",
    description: "作者提交的新版本（含直接公开和等审核的）",
    event: "catalog.version_submitted",
    dimensions: (e) => ({ kind: e.payload.kind }),
  },
  publications: {
    key: "catalog.publications",
    label: "公开版本",
    description: "新公开的版本（直接公开或审核通过）",
    event: "catalog.version_published",
    dimensions: (e) => ({ kind: e.payload.kind }),
  },
  downloads: {
    key: "catalog.downloads",
    label: "资源下载",
    description: "技能、人设的下载次数，同一访客一天内重复下载同一版本只算一次",
  },
});
