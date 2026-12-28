import { catalogMetrics } from "@numen/catalog";
import { engagementMetrics } from "@numen/engagement";
import { identityMetrics } from "@numen/identity";
import { defineMetrics, metricList } from "@numen/kernel";
import { moderationMetrics } from "@numen/moderation";
import { releasesMetrics } from "@numen/releases";

/**
 * 站点自己的访问统计：网页发一个很小的统计请求（页面被 CDN 缓存，服务器看不到访问），网站接口计数。
 * 不记 IP、不记完整网址：访客按 IP 等算出的指纹当天去重，页面只记属于哪个栏目，来源只记域名
 */
export const siteMetrics = defineMetrics()({
  pageviews: {
    key: "site.pageviews",
    label: "浏览量",
    description: "页面被打开的次数（含站内跳转）；维度 section 是栏目",
  },
  visitors: {
    key: "site.visitors",
    label: "访客",
    description:
      "当天来过的访客数，同一访客一天只算一次；多天的合计是每天访客数相加；维度 device、system、browser 是设备类型、系统、浏览器",
  },
  referrals: {
    key: "site.referrals",
    label: "外部来源",
    description: "从别的网站点进来的次数；维度 source 是来源网站的域名",
  },
});

/** 站上所有指标：各模块声明的，加上站点自己的。加了指标的模块，把它的指标并进来 */
export const METRICS = metricList(
  siteMetrics,
  identityMetrics,
  catalogMetrics,
  releasesMetrics,
  moderationMetrics,
  engagementMetrics,
);
