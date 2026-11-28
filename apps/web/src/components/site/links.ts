/** 站外链接集中放在这里，页头、页脚和首页共用，改地址只改一处 */
export const DOCS_URL = "https://numen.dwinovo.cn";
export const CURSEFORGE_URL = "https://www.curseforge.com/projects/1581109";
export const GITHUB_URL = "https://github.com/Dwinovo/minecraft-numen";
export const DISCORD_URL = "https://discord.gg/FpDCV327vX";
export const QQ_GROUP = "1121662678";

export interface NavItem {
  href: string;
  label: string;
  /** 窄屏菜单里用的文字，默认同 label */
  mobileLabel?: string;
  external?: boolean;
}

export const NAV: readonly NavItem[] = [
  { href: "/skills", label: "技能库" },
  { href: "/plugins", label: "插件", mobileLabel: "插件目录" },
  { href: DOCS_URL, label: "文档", mobileLabel: "文档 ↗", external: true },
  { href: "/publish", label: "发布" },
];
