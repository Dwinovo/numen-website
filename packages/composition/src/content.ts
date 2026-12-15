import { createKindRegistry, type License, personaKind, pluginKind, skillKind } from "@numen/catalog/rules";
import type { ReactionKind } from "@numen/engagement";
import type { ReportReason } from "@numen/moderation";

/**
 * 站上的静态配置：资源类型、许可证、互动、举报理由、通知的写法。
 * 不碰数据库，页面在构建时也能直接用（比如生成 /skills、/personas 这些路由），浏览器里也能用（发布表单）：
 * 所以这里只从各模块引用类型和纯函数（@numen/catalog/rules），不引用模块的入口。
 */

/** 站上启用的资源类型。加新类型：在 catalog 里写一个实现，再加到这里。 */
export const RESOURCE_KINDS = createKindRegistry([skillKind, personaKind, pluginKind]);

/** 发布时可选的许可证 */
export const LICENSES: readonly License[] = [
  { key: "CC-BY-4.0", label: "署名（CC BY 4.0）", summary: "可以转载、改编、商用，注明出处就行" },
  {
    key: "CC-BY-SA-4.0",
    label: "署名-相同方式共享（CC BY-SA 4.0）",
    summary: "可以转载、改编、商用，注明出处；改编后的作品也要用这个许可",
  },
  { key: "CC-BY-NC-4.0", label: "署名-非商业性使用（CC BY-NC 4.0）", summary: "可以转载、改编，注明出处，但不能商用" },
  { key: "CC0-1.0", label: "放弃版权（CC0）", summary: "放弃全部权利，任何人都可以随意使用，不用注明出处" },
  { key: "MIT", label: "MIT", summary: "可以随意使用、修改、商用，保留原来的版权声明就行" },
  {
    key: "LGPL-3.0-or-later",
    label: "LGPL 3.0（和模组相同）",
    summary: "可以使用和修改；修改后再发布，改过的部分也要用 LGPL 公开",
  },
  { key: "ARR", label: "保留所有权利", summary: "别人只能下载来自己用，不能转载或改编后再发布" },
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
 * 站内通知的种类：怎么显示（一句话、引用的原文、好坏），点了去哪（关于的那条内容，或固定页面，或不跳转）。
 * 谁、因为什么收到哪种通知见 notices.ts 的规则。通知里只存种类和参数，改这里的文案旧通知也跟着变。
 */
export interface NoticeKind {
  text: (p: Readonly<Record<string, string>>) => string;
  /** 跟在后面单独引出来的原文：被拒、下架的理由，评论、回复的内容 */
  quote?: (p: Readonly<Record<string, string>>) => string;
  /** positive：通过、恢复；negative：被拒、下架；message：别人说的话 */
  tone: "positive" | "negative" | "message";
  /** subject：去通知关于的那条内容；以 / 开头：固定页面；null：不跳转 */
  link: "subject" | `/${string}` | null;
}

export const NOTICE_KINDS = {
  version_approved: { text: (p) => `「${p.title}」的新版本通过审核，已经公开`, tone: "positive", link: "subject" },
  version_rejected: {
    text: (p) => `「${p.title}」的新版本没有通过审核`,
    quote: (p) => p.reason ?? "",
    tone: "negative",
    link: "/me/resources",
  },
  content_taken_down: {
    text: (p) => `你的${p.what}「${p.summary}」已被下架`,
    quote: (p) => p.reason ?? "",
    tone: "negative",
    link: null,
  },
  content_restored: { text: (p) => `你的${p.what}「${p.summary}」已恢复显示`, tone: "positive", link: "subject" },
  resource_commented: {
    text: (p) => `${p.who} 评论了「${p.title}」`,
    quote: (p) => p.excerpt ?? "",
    tone: "message",
    link: "subject",
  },
  comment_replied: {
    text: (p) => `${p.who} 回复了你`,
    quote: (p) => p.excerpt ?? "",
    tone: "message",
    link: "subject",
  },
} as const satisfies Record<string, NoticeKind>;

export type NoticeKindKey = keyof typeof NOTICE_KINDS;
