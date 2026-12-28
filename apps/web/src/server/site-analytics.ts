import "server-only";
import { siteMetrics } from "@numen/composition/metrics";
import { describeDevice } from "@/lib/device";
import { container } from "./container";
import { requestClient, visitorFingerprint } from "./http";
import { allKinds } from "./kinds";

/**
 * 站点的访问统计：页面发来的统计请求在这里计数（指标见 composition 的 siteMetrics）。
 * 只记栏目、设备类型和来源域名，不记 IP 和完整网址。
 */

/** 网址的第一段 → 栏目。栏目名也是看板上的维度值；不在表里的都算「其他」，免得乱填的网址变成无数个维度 */
const SECTIONS: Readonly<Record<string, string>> = {
  "": "home",
  docs: "docs",
  download: "download",
  community: "community",
  u: "profile",
  publish: "publish",
  me: "account",
  settings: "account",
  notifications: "account",
  login: "auth",
  register: "auth",
  "reset-password": "auth",
  terms: "legal",
  privacy: "legal",
  guidelines: "legal",
  copyright: "legal",
  ...Object.fromEntries(allKinds().map((k) => [k.pathSegment, k.pathSegment])),
};

/** 看板上栏目的中文名 */
export const SECTION_LABELS: Readonly<Record<string, string>> = {
  home: "首页",
  docs: "文档",
  download: "下载模组",
  community: "社区交流",
  profile: "个人主页",
  publish: "发布",
  account: "个人中心",
  auth: "登录注册",
  legal: "协议与政策",
  other: "其他",
  ...Object.fromEntries(allKinds().map((k) => [k.pathSegment, k.label])),
};

/** 看板上设备类型的中文名；系统和浏览器本身就是名字（lib/device），认不出的记为 unknown */
export const DEVICE_LABELS: Readonly<Record<string, string>> = {
  mobile: "手机、平板",
  desktop: "电脑",
  unknown: "认不出",
};

export function sectionOf(path: string): string {
  const segments = path.split("?")[0]?.split("/").filter(Boolean) ?? [];
  // 英文文档 /en/docs/... 和中文的算同一个栏目
  const first = segments[0] === "en" ? (segments[1] ?? "") : (segments[0] ?? "");
  return SECTIONS[first] ?? "other";
}

/** 从别的网站点进来的：来源网站的域名（去掉 www.）；站内跳转、直接打开的是 null */
export function referralSource(referrer: string, siteUrl: string): string | null {
  if (!referrer) return null;
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  const own = new URL(siteUrl).hostname.toLowerCase().replace(/^www\./, "");
  const source = host.replace(/^www\./, "");
  if (source === own || source.endsWith(`.${own}`) || source.length > 64) return null;
  return source;
}

/** 记一次页面浏览：浏览量按栏目，访客按天去重、按设备拆开，外部来源按域名 */
export async function recordPageview(request: Request, hit: { path: string; referrer: string }) {
  const { analytics, env } = container();
  const device = describeDevice(requestClient(request).userAgent);
  const source = referralSource(hit.referrer, env.SITE_URL);
  await Promise.all([
    analytics.counter.count(siteMetrics.pageviews.key, { dimensions: { section: sectionOf(hit.path) } }),
    analytics.counter.count(siteMetrics.visitors.key, {
      dimensions: {
        device: device.mobile ? "mobile" : "desktop",
        system: device.system ?? "unknown",
        browser: device.browser ?? "unknown",
      },
      unique: visitorFingerprint(request),
    }),
    source ? analytics.counter.count(siteMetrics.referrals.key, { dimensions: { source } }) : undefined,
  ]);
}
