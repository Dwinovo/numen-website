import { type Segment, segmentsOf } from "../keywords";
import { atLeast, CHIIKAWA_DOWNLOADS, CHIIKAWA_TOTAL } from "../metrics";
import type { SceneSpec } from "./scenes";
import type { StepSpan } from "./scenes/steps";

/**
 * 「专业能力」四项服务：文案、动画的六个步骤与时间轴、场景里的字。
 * 照作者主页 dwinovo.cn（dwinovo-sites 仓库：apps/home/src/i18n/zh.ts 的 services、data/services.ts），那边改了这里跟着改。
 * 正文里用 [方括号] 标出的关键词就是动画的步骤名，播到哪一步，同名的关键词跟着高亮。
 */
export interface Service {
  key: string;
  title: string;
  lead: string;
  segments: Segment[];
  steps: StepSpan[];
  scene: SceneSpec;
  /** 动画面板的底色 */
  tint: string;
}

interface ServiceCopy {
  title: string;
  lead: string;
  text: string;
  /** 动画的六个步骤，和 timeline 一一对应 */
  steps: readonly string[];
  /** 每个步骤在一轮（12 秒）里的起止秒数 */
  timeline: readonly (readonly [number, number])[];
  scene: SceneSpec;
  tint: string;
}

const COPY: readonly ServiceCopy[] = [
  {
    title: "FDE 工程师",
    lead: "嵌入业务现场，交付可持续运行的 AI 系统。",
    text: "以[驻场调研]切入业务现场，通过[流程梳理]定位关键环节，将模糊诉求收敛为清晰的[需求定义]；以最小成本完成[原型验证]后，推进与既有系统的[系统集成]，并持续负责[上线运营]，确保系统真正进入日常生产。",
    steps: ["驻场调研", "流程梳理", "需求定义", "原型验证", "系统集成", "上线运营"],
    timeline: [
      [0, 2],
      [2, 3.8],
      [3.8, 5.4],
      [5.4, 7],
      [7, 8.6],
      [8.6, 12],
    ],
    scene: {
      id: "fde",
      text: { onsite: "驻场", stages: ["接单", "审核", "生成", "交付"], bottleneck: "瓶颈", daily: "每日在用" },
    },
    tint: "linear-gradient(160deg, #EEF4FF 0%, #F8FAFF 100%)",
  },
  {
    title: "Agent 应用开发",
    lead: "让智能体承接可重复的知识型工作。",
    text: "以自然语言的[多轮交互]承接业务指令，由模型完成[任务规划]与[工具调用]；通过[MCP 对接]打通内部系统与外部模型，借助[记忆与上下文]保持长期一致，最终实现关键流程的[自主执行]，每一步可追溯、可干预。",
    steps: ["多轮交互", "任务规划", "工具调用", "MCP 对接", "记忆与上下文", "自主执行"],
    timeline: [
      [0, 2],
      [2, 3.6],
      [3.6, 5.2],
      [5.2, 6.8],
      [6.8, 8.4],
      [8.4, 12],
    ],
    scene: {
      id: "agent",
      text: {
        prompt: "> 整理本周客户反馈并逐一回复",
        reply: "好的，先拉取本周工单…",
        planTitle: "计划",
        plan: ["拉取工单", "归类问题", "起草回复"],
        tools: ["检索", "数据库", "发送"],
        mcpNote: "Claude · 外部系统",
        memory: "记忆",
        done: "已完成",
      },
    },
    tint: "linear-gradient(160deg, #F3EFFF 0%, #FAF8FF 100%)",
  },
  {
    title: "Minecraft 开发",
    lead: "从模组、插件到服务器，覆盖 Minecraft 的完整技术链路。",
    text: `提供[模组]与[插件]的定制开发，兼顾玩法设计与运行性能；承接[服务器运维]，涵盖部署、配置与日常维护；按需推进[服务器 AI 落地]，如智能 NPC 与运营助手；完成主流版本与加载器的[多版本适配]，并长期负责[发布与维护]。代表作全球累计下载 ${atLeast(CHIIKAWA_TOTAL)}。`,
    steps: ["插件", "模组", "服务器 AI 落地", "服务器运维", "多版本适配", "发布与维护"],
    timeline: [
      [0, 2],
      [2, 3.8],
      [3.8, 5.6],
      [5.6, 7.2],
      [7.2, 8.8],
      [8.8, 12],
    ],
    scene: {
      id: "minecraft",
      text: { plugin: "插件", mod: "模组", npcLine: "需要帮忙吗？", assistant: "AI 助手" },
      // 结尾滚动的是代表作 Chiikawa 的累计下载
      data: { downloads: CHIIKAWA_TOTAL, channels: CHIIKAWA_DOWNLOADS.map((d) => d.platform.label).join(" · ") },
    },
    tint: "linear-gradient(160deg, #EEF9F1 0%, #F8FCF9 100%)",
  },
  {
    title: "全栈开发",
    lead: "从界面到基础设施，一人贯通完整交付链路。",
    text: "负责[前端界面]与[后端服务]的整体架构，完成[数据库]建模与[API 设计]，通过自动化流程实现[部署上线]，并建立[监控运维]体系，保障产品在迭代中持续稳定。",
    steps: ["前端界面", "后端服务", "数据库", "API 设计", "部署上线", "监控运维"],
    timeline: [
      [0, 2.2],
      [2.2, 4],
      [4, 5.4],
      [5.4, 7],
      [7, 8.6],
      [8.6, 12],
    ],
    scene: { id: "fullstack", text: { service: "服务", database: "数据库", deployed: "已部署" } },
    tint: "linear-gradient(160deg, #ECF8FB 0%, #F7FCFD 100%)",
  },
];

/** 组装成组件直接用的数据；步骤与时间轴对不上、关键词不是步骤名，构建时就报错 */
export const SERVICES: readonly Service[] = COPY.map((item) => {
  const key = item.scene.id;
  if (item.steps.length !== item.timeline.length) {
    throw new Error(`services.${key}：steps 有 ${item.steps.length} 个，时间轴有 ${item.timeline.length} 段`);
  }
  const segments = segmentsOf(item.text);
  const unknown = segments.filter((s) => s.keyword && !item.steps.includes(s.text)).map((s) => s.text);
  if (unknown.length) throw new Error(`services.${key}：关键词不在 steps 里：${unknown.join("、")}`);
  return {
    key,
    title: item.title,
    lead: item.lead,
    segments,
    steps: item.timeline.map(([start, end], i) => ({ name: item.steps[i] ?? "", start, end })),
    scene: item.scene,
    tint: item.tint,
  };
});
