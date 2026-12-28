/**
 * 从浏览器的 User-Agent 认出是什么设备、什么浏览器，登录设备列表上显示成「Windows · Chrome」。
 * 只为了让人认出自己的设备，不求全：按顺序第一个对上的算数（Edge、Opera、微信的 UA 里也带 Chrome、Safari，要排在前面）。
 */
const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/Windows/, "Windows"],
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/HarmonyOS|OpenHarmony/, "鸿蒙"],
  [/Android/, "Android"],
  [/Macintosh|Mac OS X/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/MicroMessenger\//, "微信"],
  [/QQBrowser\//, "QQ 浏览器"],
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

export interface Device {
  /** 「Windows · Chrome」，认不出的部分省掉；都认不出是「未知设备」 */
  name: string;
  /** 系统、浏览器，认不出是 null */
  system: string | null;
  browser: string | null;
  /** 手机、平板 */
  mobile: boolean;
}

const first = (rules: readonly (readonly [RegExp, string])[], ua: string) =>
  rules.find(([pattern]) => pattern.test(ua))?.[1];

export function describeDevice(userAgent: string | null | undefined): Device {
  const ua = userAgent ?? "";
  const system = first(SYSTEMS, ua) ?? null;
  const browser = first(BROWSERS, ua) ?? null;
  const parts = [system, browser].filter(Boolean);
  return {
    name: parts.length > 0 ? parts.join(" · ") : "未知设备",
    system,
    browser,
    mobile: /Mobile|Android|iPhone|iPad|HarmonyOS/.test(ua),
  };
}
