import { defineMetrics } from "@numen/kernel";
import type { ReleasesEvents } from "./events";

/** releases 的统计指标（kernel 的 defineMetrics），数据看板显示 */
export const releasesMetrics = defineMetrics<ReleasesEvents>()({
  published: {
    key: "releases.published",
    label: "模组发版",
    description: "新登记的模组版本，一个 MC 版本上的一次发版算一个",
    event: "releases.published",
    // 补加载器以前也发 releases.published（现在是 releases.loaders_added）：按版本去重，重建历史时不重复算
    unique: (e) => e.payload.releaseId,
    dimensions: (e) => ({ mc: e.payload.mc, channel: e.payload.channel }),
  },
  downloads: {
    key: "releases.downloads",
    label: "模组下载",
    description: "模组 jar 的下载次数，同一访客一天内重复下载同一个文件只算一次；按 MC 版本、加载器、渠道拆开",
  },
});
