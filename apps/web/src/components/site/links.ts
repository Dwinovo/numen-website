import { DOC_LOCALES } from "@/lib/docs/config";

/** 站外链接集中放在这里，页头、页脚和首页共用，改地址只改一处 */
/**
 * 站方自己的静态文件（首页视频、大图）：COS 静态桶 + EdgeOne，和用户上传的文件（files.numenai.cn）分开。
 * 文件名带内容哈希、永久缓存，用 worker 的 upload-static 上传（ADR site 0004）
 */
export const STATIC_ORIGIN = "https://static.numenai.cn";
export const staticUrl = (key: string) => `${STATIC_ORIGIN}/${key}`;
export const CURSEFORGE_URL = "https://www.curseforge.com/projects/1581109";
/** Modrinth 上的项目页（用项目 ID，改了短名也不失效；ID 同模组仓库 publish.yml） */
export const MODRINTH_URL = "https://modrinth.com/mod/b1E5VR0g";
export const GITHUB_URL = "https://github.com/Dwinovo/minecraft-numen";
export const DISCORD_URL = "https://discord.gg/FpDCV327vX";
/** 玩家 QQ 群（1121662678）的官方加群链接：QQ 里「分享群 → 复制链接」生成，手机上拉起 QQ，电脑上显示加群二维码 */
export const QQ_GROUP_URL = "https://qm.qq.com/q/759LZVCbJK";
/** 反馈问题与功能建议的入口：模组仓库的 Issues */
export const ISSUES_URL = `${GITHUB_URL}/issues`;
/**
 * 作者本人的联系方式与内容平台账号（「社区交流」页用）。和作者主页 dwinovo.cn 同一套
 * （那边的出处是 dwinovo-sites 仓库 apps/home/src/data/profile.ts），那边改了这里跟着改。
 */
export const AUTHOR_SITE_URL = "https://dwinovo.cn/zh/";
export const BILIBILI_URL = "https://space.bilibili.com/92408858";
export const DOUYIN_URL = "https://www.douyin.com/search/Dwinovo";
export const XIAOHONGSHU_URL = "https://www.xiaohongshu.com/search_result?keyword=95851739463";
export const X_URL = "https://x.com/Dwinovo";
export const TELEGRAM_URL = "https://t.me/Dwinovo";
/** 微信号：没有网址，只能复制后在微信里搜 */
export const WECHAT_ID = "Dwinovo";
/** 站务联系和投诉举报的邮箱，协议、隐私政策、社区规范共用；以后换成本站域名的邮箱只改这里 */
export const CONTACT_EMAIL = "2328703107@qq.com";
/**
 * 本站的运营者（个人信息处理者），用户协议和隐私政策里写明（个人信息保护法第十七条要求告知处理者的名称和联系方式）。
 * 只写备案主体的名称，不写经营者个人姓名；页脚不写，备案号可以查到主办单位。
 */
export const OPERATOR = "北流市炬行软件开发工作室（个体工商户）";

/** ICP 备案号，页脚悬挂并链接到工信部备案系统（管局要求） */
export const ICP_NUMBER = "桂ICP备2026028036号-1";
export const MIIT_URL = "https://beian.miit.gov.cn/";
/**
 * 公安联网备案号（全国互联网安全管理服务平台），页脚悬挂在 ICP 号后面：前面放公安备案图标，
 * 链接到平台上这个网站的查询页（公安机关要求，格式照平台给的 HTML 代码）。
 */
export const PSB_NUMBER = "桂公网安备45098102000605号";
export const PSB_URL = "https://beian.mps.gov.cn/#/query/webSearch?code=45098102000605";
/** 公安备案图标，取自平台 beian.mps.gov.cn 的官方图标 */
export const PSB_ICON = "/images/beian/gongan.png";

export interface NavItem {
  href: string;
  label: string;
  /** 图标名，见 NavIcon；资源类型用它的 key */
  icon: string;
  external?: boolean;
}

/**
 * 页头导航：技能、人设、插件本质都是资源，收进一个「发现资源」下拉（按已注册的类型生成）；
 * 后面是这几个固定入口，「发布」单独放在右边
 */
/** 文档（站内，地址取文档配置里中文文档的前缀）。和「下载模组」一样用动宾的叫法 */
export const DOCS: NavItem = { href: DOC_LOCALES.zh.prefix, label: "阅读文档", icon: "docs" };
/** 下载模组：本站的下载页（Modrinth、CurseForge 在下载页里作为备选）。页头、首页和页脚共用，叫法一致 */
export const DOWNLOAD: NavItem = { href: "/download", label: "下载模组", icon: "download" };
/** 社区交流：玩家社区（QQ 群、Discord）、作者的联系方式与介绍 */
export const COMMUNITY: NavItem = { href: "/community", label: "社区交流", icon: "community" };
export const NAV: readonly NavItem[] = [DOCS, DOWNLOAD, COMMUNITY];
export const PUBLISH: NavItem = { href: "/publish", label: "发布", icon: "publish" };

/** 资源类型的导航项。只要 key、显示名和网址段，不必把整个类型定义（含校验逻辑）带进浏览器 */
export const kindNav = (kinds: readonly { key: string; label: string; pathSegment: string }[]): NavItem[] =>
  kinds.map((k) => ({ href: `/${k.pathSegment}`, label: k.label, icon: k.key }));

/** 某人的公开主页 */
export const profileHref = (username: string) => `/u/${encodeURIComponent(username)}`;
