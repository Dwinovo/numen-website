/** 站外链接集中放在这里，页头、页脚和首页共用，改地址只改一处 */
export const DOCS_URL = "https://numen.dwinovo.cn";
export const CURSEFORGE_URL = "https://www.curseforge.com/projects/1581109";
export const GITHUB_URL = "https://github.com/Dwinovo/minecraft-numen";
export const DISCORD_URL = "https://discord.gg/FpDCV327vX";
export const QQ_GROUP = "1121662678";
/** 站务联系和投诉举报的邮箱，协议、隐私政策、社区规范共用；以后换成本站域名的邮箱只改这里 */
export const CONTACT_EMAIL = "2328703107@qq.com";

/** ICP 备案号，页脚悬挂并链接到工信部备案系统（管局要求） */
export const ICP_NUMBER = "桂ICP备2026028036号-1";
export const MIIT_URL = "https://beian.miit.gov.cn/";

export interface NavItem {
  href: string;
  label: string;
  /** 窄屏菜单里用的文字，默认同 label */
  mobileLabel?: string;
  external?: boolean;
}

/** 资源类型（技能、人设、插件……）的入口由页头按已注册的类型生成，排在这几项前面 */
export const NAV: readonly NavItem[] = [
  { href: DOCS_URL, label: "文档", mobileLabel: "文档 ↗", external: true },
  { href: "/publish", label: "发布" },
];

/** 资源类型的导航项。只要显示名和网址段，不必把整个类型定义（含校验逻辑）带进浏览器 */
export const kindNav = (kinds: readonly { label: string; pathSegment: string }[]): NavItem[] =>
  kinds.map((k) => ({ href: `/${k.pathSegment}`, label: k.label }));
