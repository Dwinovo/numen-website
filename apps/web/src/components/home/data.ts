/** 首页展示用的静态内容。技能、插件都是示例，等技能库上线后改成从接口取 */

const DIRT = ["#94603A", "#a26d44", "#875532"] as const;
const NETHERRACK = ["#7A2E2E", "#8E3A3A", "#622424"] as const;
type Shades = readonly [string, string, string];

export interface Flyer {
  id: string;
  /** 顶面：主色、亮斑、暗斑 */
  top: Shades;
  /** 侧面：主色、亮斑、暗斑 */
  side: Shades;
  /** 有光环的方块不画拖尾 */
  halo?: boolean;
}

/** 围着大字转圈的方块，颜色仿各种「顶上长东西」的方块 */
export const FLYERS: readonly Flyer[] = [
  { id: "snowy-grass", top: ["#F2F5F8", "#FFFFFF", "#D8E2EA"], side: DIRT, halo: true },
  { id: "mycelium", top: ["#8E7A9E", "#A08AB0", "#76638A"], side: DIRT },
  { id: "crimson-nylium", top: ["#B0262C", "#C93B3B", "#8F1E24"], side: NETHERRACK },
  { id: "warped-nylium", top: ["#2B9C8C", "#3DB3A1", "#1F7F72"], side: NETHERRACK, halo: true },
  { id: "podzol", top: ["#7B5A2C", "#8E6A36", "#634722"], side: DIRT },
  { id: "grass", top: ["#5DBB48", "#6ec858", "#52ae3e"], side: DIRT },
];

export const HERO_TAGS = ["挖矿", "建造", "农场", "战斗", "屠龙", "模组机器"];

export const RUNS_ON: readonly [string, string][] = [
  ["Minecraft 1.20.1 – 26.2", "共 13 个版本"],
  ["Fabric · Forge · NeoForge", "三家加载器"],
  ["OpenAI · Anthropic 协议", "DeepSeek、Kimi、通义千问、豆包都能用"],
  ["MCP 服务器", "Claude Code、Codex、Cursor 可外接驱动"],
];

export interface Job {
  title: string;
  /** 作者/名称，也是安装命令里的参数 */
  slug: string;
  /** 站上已经有这个技能（官方技能），可以链到详情页；其余是示意，链到技能列表 */
  onSite?: boolean;
  when: string;
  does: string;
  chat: readonly (readonly ["q" | "a", string])[];
}

export const JOBS: readonly Job[] = [
  {
    title: "建筑设计",
    slug: "numen/building_design",
    onSite: true,
    when: "你让它盖房子、改造建筑时",
    does: "看地形和群系选材，定层高和门洞，做屋顶的檐口和屋脊",
    chat: [
      ["q", "在河边给我盖个日式小屋"],
      ["a", "河岸有坡，我先用圆石垫一层地基。墙用深色橡木，屋顶做成歇山顶，檐口挑出一格。"],
      ["q", "门朝河"],
      ["a", "好，门改到南面朝河，门口铺两格台阶下到水边。"],
    ],
  },
  {
    title: "游戏进程",
    slug: "numen/game_progression",
    onSite: true,
    when: "你给它一个长期目标时",
    does: "拆出从木镐到屠龙的每个阶段，算清每一步要的材料",
    chat: [
      ["q", "今晚咱们能打到末地吗"],
      ["a", "还差两样：烈焰棒 7 根，末影珍珠 12 颗。我建议先去下界要塞，珍珠可以跟猪灵换。"],
    ],
  },
  {
    title: "下界",
    slug: "numen/the_nether",
    onSite: true,
    when: "要去下界、找要塞、换金锭时",
    does: "搭门、按 8:1 换算坐标，躲开岩浆海，找到烈焰人刷怪笼",
    chat: [
      ["q", "去下界拿烈焰棒"],
      ["a", "主世界坐标 (800, 64, -240) 对应下界 (100, -30)。要塞大概在东北方向，我带了火抗药水。"],
    ],
  },
  {
    title: "农场管家",
    slug: "mia/farm_keeper",
    when: "你让它看家、管农田时",
    does: "定时巡田，成熟就收割补种，箱子快满时提醒你",
    chat: [
      ["q", "我出门了，你看着农场"],
      ["a", "收到。小麦还有两轮成熟，我每 10 分钟巡一次；胡萝卜那箱快满了，我先腾到旁边的空箱。"],
    ],
  },
  {
    title: "机械动力铁工厂",
    slug: "dwin/create_iron_farm",
    when: "整合包里装了机械动力时",
    does: "按坐标搭村民围栏和僵尸恐吓，用传送带收集铁锭",
    chat: [
      ["q", "在 (120, 70, 40) 建个刷铁机"],
      ["a", "需要 3 个村民和 1 只僵尸。村民我去附近村庄引过来，传送带和漏斗的材料清单发你了。"],
    ],
  },
  {
    title: "服务器生存公约",
    slug: "steve_cn/server_rules",
    when: "在多人服务器上时",
    does: "不拆别人的建筑、不进私人领地、公共农场取用后补种",
    chat: [
      ["q", "把那边的房子拆了拿木头"],
      ["a", "那是玩家 Ender_Tea 的房子，按服务器公约我不能拆。我去南边树林砍一组橡木，十分钟回来。"],
    ],
  },
];

const PLUGIN_BASE = "https://github.com/Dwinovo/minecraft-numen/tree/main/plugins/";

/** [仓库目录, 中文名, 对应模组] */
export const PLUGINS = (
  [
    ["tlm", "车万女仆", "Touhou Little Maid"],
    ["ysm", "是，史蒂夫模型", "Yes Steve Model"],
    ["jei", "JEI 物品管理器", "Just Enough Items"],
    ["curios", "Curios 饰品栏", "Curios API"],
    ["ftbquests", "FTB 任务", "FTB Quests"],
    ["kubejs", "KubeJS", "KubeJS"],
    ["litematica", "Litematica 投影", "Litematica"],
    ["kaleidoscope", "Kaleidoscope", "Kaleidoscope"],
  ] as const
).map(([dir, title, mod]) => ({ dir, title, mod, url: PLUGIN_BASE + dir }));

/** 玩家常说的话，两行反向滚动：[原话, 用到的技能] */
export const SAYINGS: readonly (readonly [string, string])[][] = [
  [
    ["去挖一组铁回来", "挖矿 · 熔炼"],
    ["在我站的地方盖个小屋", "建筑设计"],
    ["今晚帮我守夜", "守夜人"],
    ["把箱子里的东西分类放好", "整理"],
    ["咱们去打末影龙", "游戏进程 · 末地"],
    ["给我烤一组牛排", "熔炼 · 食物"],
  ],
  [
    ["去下界拿 7 根烈焰棒", "下界"],
    ["跟那个村民换经验修补", "村民与交易"],
    ["在河边修一座拱桥", "建筑设计"],
    ["小麦熟了就收了补种", "农场管家"],
    ["按这个投影一层层盖", "Litematica 插件"],
    ["帮女仆分配工作", "车万女仆插件"],
  ],
];

/** [问候语, lang, 语言名] */
export const HELLOS: readonly (readonly [string, string, string])[] = [
  ["你好", "zh", "中文"],
  ["Hello", "en", "English"],
  ["こんにちは", "ja", "日本語"],
  ["안녕하세요", "ko", "한국어"],
  ["Привет", "ru", "Русский"],
  ["Hola", "es", "Español"],
  ["Bonjour", "fr", "Français"],
  ["Olá", "pt", "Português"],
];

/** [Minecraft 版本, 加载器, Java] */
export const VERSIONS: readonly (readonly [string, string, string])[] = [
  ["1.20.1、1.20.2、1.20.4", "Fabric、Forge", "17"],
  ["1.20.6、1.21、1.21.1、1.21.4、1.21.5、1.21.8、1.21.10、1.21.11", "Fabric、NeoForge", "21"],
  ["26.1.2、26.2", "Fabric、NeoForge", "25"],
];

export const FAQ: readonly (readonly [string, string])[] = [
  [
    "我的 API Key 安全吗？",
    "安全。推理发生在你自己的客户端上，API Key 只保存在本地，直接发往你选择的模型服务，不经过任何第三方服务器，也不会上传到游戏服务器。",
  ],
  ["联机服能用吗？", "能。服务端和客户端都安装后即可在联机服中使用，每位玩家用自己的 API Key 驱动自己的智能体。"],
  ["要花钱吗？", "模组本身开源免费。调用大模型用的是你自己的 API Key，费用由你选择的模型服务决定。"],
  [
    "技能库里的技能安全吗？",
    "技能只能是纯文本，上传后先过格式检查和内容审核，管理员通过后才会公开。插件只收录外部链接，本站不托管 jar 文件。",
  ],
];
