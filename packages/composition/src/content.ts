import {
  createKindRegistry,
  type License,
  personaKind,
  pluginKind,
  skillKind,
  type TagDefinition,
} from "@numen/catalog";
import type { ReactionKind } from "@numen/engagement";
import type { ReportReason } from "@numen/moderation";

/**
 * 站上启用的资源类型。加新类型：在 catalog 里写一个实现，再加到这里。
 * 这个文件不碰数据库，页面在构建时也能直接用（比如生成 /skills、/personas 这些路由）。
 */
export const RESOURCE_KINDS = createKindRegistry([skillKind, personaKind, pluginKind]);

/** 发布时可选的许可证 */
export const LICENSES: readonly License[] = [
  { key: "CC-BY-4.0", label: "署名（CC BY 4.0）" },
  { key: "CC-BY-SA-4.0", label: "署名-相同方式共享（CC BY-SA 4.0）" },
  { key: "CC-BY-NC-4.0", label: "署名-非商业性使用（CC BY-NC 4.0）" },
  { key: "CC0-1.0", label: "放弃版权（CC0）" },
  { key: "MIT", label: "MIT" },
  { key: "LGPL-3.0-or-later", label: "LGPL 3.0（和模组相同）" },
  { key: "ARR", label: "保留所有权利" },
];

// 玩法类标签用在技能和插件上，性格类标签用在人设上
const GAMEPLAY = [skillKind.key, pluginKind.key];
const CHARACTER = [personaKind.key];

/** 标签。部署时同步进数据库，顺序就是页面上的顺序。 */
export const TAGS: readonly TagDefinition[] = [
  { key: "survival", label: "生存", kinds: GAMEPLAY },
  { key: "building", label: "建筑", kinds: GAMEPLAY },
  { key: "mining", label: "挖矿", kinds: GAMEPLAY },
  { key: "farming", label: "农牧", kinds: GAMEPLAY },
  { key: "crafting", label: "合成冶炼", kinds: GAMEPLAY },
  { key: "combat", label: "战斗", kinds: GAMEPLAY },
  { key: "exploration", label: "探索", kinds: GAMEPLAY },
  { key: "trading", label: "交易", kinds: GAMEPLAY },
  { key: "magic", label: "附魔酿造", kinds: GAMEPLAY },
  { key: "redstone", label: "红石", kinds: GAMEPLAY },
  { key: "progression", label: "游戏进程", kinds: GAMEPLAY },
  { key: "mod-integration", label: "模组联动", kinds: GAMEPLAY },
  { key: "utility", label: "工具", kinds: GAMEPLAY },
  { key: "roleplay", label: "角色扮演", kinds: CHARACTER },
  { key: "companion", label: "陪伴", kinds: CHARACTER },
];

/** 发布官方技能和人设的系统账号 */
export const OFFICIAL_ACCOUNT = {
  username: "numen",
  displayName: "Numen 官方",
  bio: "言出法随官方维护的技能和人设，和模组内置的保持一致。",
};

/** 站上的内容种类（ContentRef.type）。下架、举报、封禁后隐藏都按种类登记的实现处理，见 index.ts */
export const CONTENT_TYPES = { resource: "resource", comment: "comment" } as const;

/** 内容种类的中文名，后台显示用 */
export const CONTENT_LABELS: Readonly<Record<string, string>> = {
  [CONTENT_TYPES.resource]: "资源",
  [CONTENT_TYPES.comment]: "评论",
};

/** 可以评论的内容 */
export const COMMENTABLE: readonly string[] = [CONTENT_TYPES.resource];

/**
 * 互动的种类：键存进数据库，label 是按钮上的字，targets 是能对哪些内容做。
 * 加一种（比如给评论点赞）只改这里。
 */
export const REACTIONS = {
  like: { label: "点赞", targets: [CONTENT_TYPES.resource] },
  favorite: { label: "收藏", targets: [CONTENT_TYPES.resource] },
} as const satisfies Record<string, ReactionKind>;

export type ReactionKey = keyof typeof REACTIONS;

/** 算「点赞」的那种互动：资源存它的数量，用于「点赞最多」排序 */
export const LIKE_REACTION: ReactionKey = "like";

/** 个人主页上「收藏」列出的那种互动 */
export const FAVORITE_REACTION: ReactionKey = "favorite";

/** 举报原因的选项，顺序就是页面上的顺序 */
export const REPORT_REASONS: readonly ReportReason[] = [
  { key: "illegal", label: "违法违规" },
  { key: "porn", label: "色情低俗" },
  { key: "abuse", label: "辱骂、人身攻击" },
  { key: "spam", label: "广告、刷屏" },
  { key: "infringement", label: "侵犯版权或抄袭" },
  { key: "malicious", label: "恶意内容（外挂、破坏存档、诱导下载）" },
  { key: "other", label: "其他" },
];

/**
 * 站内通知的种类：怎么显示（文字）、点了去哪（关于的那条内容，或固定页面，或不跳转）。
 * 谁、因为什么收到哪种通知见 notices.ts 的规则。通知里只存种类和参数，改这里的文案旧通知也跟着变。
 */
export interface NoticeKind {
  text: (p: Readonly<Record<string, string>>) => string;
  /** subject：去通知关于的那条内容；以 / 开头：固定页面；null：不跳转 */
  link: "subject" | `/${string}` | null;
}

export const NOTICE_KINDS = {
  version_approved: { text: (p) => `「${p.title}」的新版本通过审核，已经公开`, link: "subject" },
  version_rejected: { text: (p) => `「${p.title}」的新版本没有通过审核：${p.reason}`, link: "/me/resources" },
  content_taken_down: { text: (p) => `你的${p.what}「${p.summary}」已被下架：${p.reason}`, link: null },
  content_restored: { text: (p) => `你的${p.what}「${p.summary}」已恢复显示`, link: "subject" },
  resource_commented: { text: (p) => `${p.who} 评论了「${p.title}」：${p.excerpt}`, link: "subject" },
  comment_replied: { text: (p) => `${p.who} 回复了你：${p.excerpt}`, link: "subject" },
} as const satisfies Record<string, NoticeKind>;

export type NoticeKindKey = keyof typeof NOTICE_KINDS;
