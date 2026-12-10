import { BILIBILI, type BrandLink, CURSEFORGE, DOUYIN, GITHUB, MODRINTH, XIAOHONGSHU } from "@/components/site/brands";
import { atLeast, CHIIKAWA_DOWNLOADS, CHIIKAWA_TOTAL, CREATOR, compact, grouped } from "./metrics";

/**
 * 「社区交流」页里作者介绍的内容：个人卡片、关于我、代表作品（专业能力见 services/services.ts）。
 * 文案和数字逐字取自作者主页 dwinovo.cn（dwinovo-sites 仓库：apps/home/src/i18n/zh.ts 的文案，
 * packages/registry 的数据），那边改了这里跟着改。文中用 [方括号] 标出的词在页面上高亮。
 */

export interface Stat {
  value: string;
  label: string;
}

export const AUTHOR = {
  name: "Dwinovo",
  school: "北邮本硕",
  roles: "FDE 工程师 · Agent 应用开发 · Minecraft 开发",
  avatar: "/images/community/avatar.webp",
  avatarAlt: "Dwinovo 的头像：戴眼镜的小兔子",
};

/**
 * 关于作者右侧的数据格：各个作品加起来带来的影响（视频取全网数据，模组取 Chiikawa 各平台的下载，数字见 metrics.ts）。
 * 头一项单独放进主题色大格，其余放深色格。
 */
export const IMPACT = {
  title: "作品影响力",
  stats: [
    { value: atLeast(CREATOR.plays), label: `${CREATOR.works}+ 条技术视频全网累计播放` },
    { value: atLeast(CHIIKAWA_TOTAL), label: "模组全球累计下载" },
    { value: atLeast(CREATOR.likes), label: "视频累计获赞" },
  ] satisfies [Stat, ...Stat[]],
};

export const ABOUT = {
  title: "用代码构建未来",
  paragraphs: [
    "我热衷于用代码构建未来。工作聚焦 Agent 开发与全栈工程，让智能体不止于对话，而是能在复杂、有状态的环境中可靠地行动。",
    "工程之外，我也关注如何把技术想法变成真正的产品：技术不该只是硬核，更要产生真实的影响。目前就读于北京邮电大学网络空间安全专业，已推免本校硕士。",
  ],
  invite: {
    title: "合作与交流",
    text: "项目合作、技术咨询或日常交流，欢迎通过以下方式联系。",
  },
};

export interface Work {
  key: string;
  name: string;
  role: string;
  quote: string;
  /** 高亮词上的悬停提示 */
  tip?: string;
  cover: string;
  coverAlt: string;
  stats: Stat[];
  links: BrandLink[];
  /** 项目官网：标题与宣传图链过去 */
  site?: string;
}

/** 代表作品（言出法随就是本站，不再列） */
export const WORKS: readonly Work[] = [
  {
    key: "creator",
    name: "万圣 Dwin",
    role: "技术内容创作者",
    quote: `以 Minecraft 为场景，用视频呈现具身智能的落地过程：让大模型驱动的角色感知环境、理解指令并自主行动。从为动漫 IP 角色接入大模型，到让 Claude、GPT、DeepSeek 在游戏中完成建造与探索，自 2024 年起累计发布 ${CREATOR.works}+ 条作品。`,
    cover: "/images/community/works/creator.webp",
    coverAlt: "万圣 Dwin 宣传图：夜里的片场，兔子导演坐在导演椅上看镜头，三个 AI 角色在火把光里盖房子",
    stats: [
      { value: atLeast(CREATOR.plays), label: "全网累计播放" },
      { value: atLeast(CREATOR.likes), label: "累计获赞" },
      { value: compact(CREATOR.topPlays), label: "单条最高播放" },
    ],
    links: [
      { brand: DOUYIN, href: DOUYIN.url },
      { brand: BILIBILI, href: BILIBILI.url },
      { brand: XIAOHONGSHU, href: XIAOHONGSHU.url },
    ],
  },
  {
    key: "chiikawa",
    name: "Chiikawa",
    role: "Minecraft 智能宠物模组",
    quote:
      "基于意图状态机的智能宠物模组，通过持续感知环境，按优先级与前置条件切换状态，并由职业系统驱动耕种与战斗行为。配套自研动画引擎，兼容基岩版模型格式，支持 Molang 表达式编译与多通道动画混合，覆盖 Fabric、NeoForge、Forge 三大加载器。",
    cover: "/images/community/works/chiikawa.webp",
    coverAlt: "Chiikawa 模组宣传图：黄昏的小木屋前，主人和小伙伴们围着篝火休息",
    stats: [
      { value: grouped(CHIIKAWA_TOTAL), label: "累计下载" },
      { value: String(CHIIKAWA_DOWNLOADS.length), label: "发布平台" },
    ],
    links: [
      { brand: GITHUB, href: "https://github.com/Dwinovo/minecraft-chiikawa" },
      { brand: CURSEFORGE, href: "https://www.curseforge.com/minecraft/mc-mods/chiikawa" },
      { brand: MODRINTH, href: "https://modrinth.com/mod/pT971QUb" },
    ],
    site: "https://chiikawa.dwinovo.cn/zh/",
  },
  {
    key: "fde",
    name: "代运营 FDE 工程",
    role: "FDE 前线部署",
    quote:
      "以 FDE 工程师与[代运营公司]合作，深入运营一线梳理业务流程，将文本生成、图像生成等大模型能力接入核心业务链路，完成从需求定义、原型验证到系统集成的端到端交付。系统已稳定上线，由业务团队日常使用。",
    tip: "合同期限未至，此处需要保密(>_<)",
    cover: "/images/community/works/fde.webp",
    coverAlt:
      "代运营 FDE 宣传图：村庄工坊里，村民排队提需求，Numen 同时操作文字和画作两块全息屏，兔子拿着写字板在一旁驻场，做好的地图被村民开心地带走",
    stats: [
      { value: "驻场", label: "业务一线" },
      { value: "已上线", label: "日常在用" },
      { value: "全流程", label: "需求至交付" },
    ],
    links: [],
  },
];
