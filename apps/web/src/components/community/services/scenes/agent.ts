import {
  ACCENT,
  circle,
  clamp01,
  easeBack,
  easeInOut,
  type Frame,
  guide,
  INK,
  type Label,
  lerp,
  PAPER,
  progress,
  roundRect,
  type Scene,
  type Shape,
  solid,
  stroke,
  text,
} from "./draw";

export interface AgentSceneText {
  /** 用户打进去的指令（逐字出现） */
  prompt: string;
  reply: string;
  planTitle: string;
  plan: readonly [string, string, string];
  /** 三个工具：检索、数据库、发送 */
  tools: readonly [string, string, string];
  mcpNote: string;
  memory: string;
  /** 「3 已完成」里数字后面的字 */
  done: string;
}

type Point = readonly [number, number];

/** Agent：一句话下任务，拆成计划，调工具、接 MCP、带着记忆，自己跑完 */
export function agentScene(copy: AgentSceneText): Scene {
  const agent: Point = [640, 300];
  const toolAt: readonly Point[] = [
    [900, 130],
    [900, 300],
    [900, 450],
  ];
  const sink: Point = [1150, 300];

  return (t): Frame => {
    const shapes: Shape[] = [];
    const labels: Label[] = [];

    // 对话：指令逐字打出，模型回一句
    shapes.push(stroke(roundRect(80, 60, 420, 72, 12), easeInOut(progress(t, 0.1, 0.7))));
    const typed = Math.floor(progress(t, 0.4, 1.8) * copy.prompt.length);
    const caret = t < 2.4 && (t * 2) % 1 < 0.5 ? "_" : "";
    labels.push(text(102, 104, copy.prompt.slice(0, typed) + caret, 1, { size: 20, fillOpacity: 0.9 }));
    shapes.push(
      stroke(roundRect(160, 148, 340, 52, 12), easeInOut(progress(t, 1.4, 1.9)), { width: 2, strokeOpacity: 0.5 }),
    );
    labels.push(text(180, 181, copy.reply, progress(t, 1.7, 2), { size: 17 }));

    // 智能体本体
    const [ax, ay] = agent;
    shapes.push(guide(`M500 96Q610 110 ${ax} ${ay - 40}`, progress(t, 2, 2.6)));
    shapes.push(solid(circle(ax, ay, 38), PAPER, progress(t, 2.2, 2.4)));
    shapes.push(stroke(circle(ax, ay, 38), easeInOut(progress(t, 2.2, 2.8))));
    shapes.push(
      stroke(circle(ax, ay, 54), 1, {
        width: 2,
        strokeOpacity: 0.5,
        opacity: progress(t, 2.6, 3),
        dash: "0.012 0.035",
        dashOffset: -((t * 0.05) % 1),
      }),
    );
    shapes.push(solid(circle(ax, ay, Math.max(0.01, 8 * easeBack(progress(t, 2.7, 3)))), INK, progress(t, 2.7, 2.8)));

    // 计划清单，最后逐条打勾
    labels.push(text(90, 236, copy.planTitle, progress(t, 2.3, 2.6), { size: 15, fillOpacity: 0.45 }));
    copy.plan.forEach((step, i) => {
      const y = 268 + i * 44;
      const appear = progress(t, 2.4 + i * 0.3, 2.8 + i * 0.3);
      shapes.push(stroke(roundRect(90, y - 14, 26, 26, 6), appear, { width: 2 }));
      labels.push(text(130, y + 6, step, appear, { size: 18, fillOpacity: 0.7 }));
      shapes.push(
        stroke(`M96 ${y}l5 6l10 -11`, progress(t, 9 + i * 0.8, 9.3 + i * 0.8), { stroke: ACCENT, width: 2.5 }),
      );
    });

    // 三个工具
    toolAt.forEach(([x, y], i) => {
      shapes.push(
        guide(`M${ax + 38} ${ay}L${x - 24} ${y}`, easeInOut(progress(t, 3.6 + i * 0.15, 4.3 + i * 0.15)), {
          strokeOpacity: 0.35,
        }),
      );
      const shown = progress(t, 4 + i * 0.15, 4.3 + i * 0.15);
      const d =
        i === 0
          ? roundRect(x - 20, y - 20, 40, 40, 8)
          : i === 1
            ? `M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 24}L${x - 24} ${y}Z`
            : circle(x, y, 22);
      shapes.push(solid(d, PAPER, shown));
      shapes.push(stroke(d, easeInOut(shown)));
      labels.push(text(x + 40, y + 7, copy.tools[i] ?? "", progress(t, 4.3, 4.7), { size: 18 }));
    });

    // MCP
    shapes.push(stroke(`M${ax} ${ay + 38}V430`, easeInOut(progress(t, 5.2, 5.7)), { stroke: ACCENT, width: 2 }));
    if (t > 5.7) {
      const u = ((t - 5.7) * 0.9) % 1;
      const v = u < 0.5 ? u * 2 : 2 - u * 2;
      shapes.push(solid(circle(ax, lerp(ay + 40, 428, v), 5), ACCENT, progress(t, 5.7, 6)));
    }
    shapes.push(solid(roundRect(560, 430, 160, 54, 12), PAPER, progress(t, 5.4, 5.6)));
    shapes.push(stroke(roundRect(560, 430, 160, 54, 12), easeInOut(progress(t, 5.4, 6))));
    labels.push(text(640, 464, "MCP", progress(t, 5.8, 6.1), { anchor: "middle", size: 20, fillOpacity: 0.9 }));
    labels.push(text(640, 510, copy.mcpNote, progress(t, 6, 6.3), { anchor: "middle", size: 15 }));

    // 记忆：三张叠起来的卡片
    for (let i = 0; i < 3; i++) {
      const p = easeInOut(progress(t, 6.8 + i * 0.2, 7.3 + i * 0.2));
      const card = roundRect(410 + i * 10, 372 - i * 10, 110, 64, 10);
      shapes.push(solid(card, PAPER, p));
      shapes.push(stroke(card, p, { width: 2 }));
    }
    labels.push(text(485, 462, copy.memory, progress(t, 7.4, 7.7), { anchor: "middle", size: 17 }));
    shapes.push(guide(`M540 380L${ax - 34} ${ay + 20}`, progress(t, 7.6, 8), { strokeOpacity: 0.35 }));

    // 任务一件件经工具流向完成
    const [sx, sy] = sink;
    shapes.push(stroke(circle(sx, sy, 26), easeInOut(progress(t, 8.2, 8.7))));
    toolAt.forEach(([x, y]) => {
      shapes.push(guide(`M${x + 24} ${y}L${sx - 26} ${sy}`, easeInOut(progress(t, 8.2, 8.8)), { strokeOpacity: 0.35 }));
    });
    let done = 0;
    for (let k = 0; k < 8; k++) {
      const e = t - (8.6 + k * 0.4);
      if (e < 0) continue;
      if (e > 1.2) {
        done++;
        continue;
      }
      const route: readonly Point[] = [agent, toolAt[k % 3] ?? agent, sink];
      const seg = e < 0.6 ? 0 : 1;
      const u = easeInOut(clamp01((e - seg * 0.6) / 0.6));
      const from = route[seg] ?? agent;
      const to = route[seg + 1] ?? sink;
      shapes.push(solid(circle(lerp(from[0], to[0], u), lerp(from[1], to[1], u), 7), k % 4 === 3 ? ACCENT : INK, 1));
    }
    shapes.push(solid(circle(sx, sy, 12), INK, progress(t, 8.6, 8.9)));
    labels.push(text(sx, 362, `${done} ${copy.done}`, progress(t, 8.6, 9), { anchor: "middle", size: 17 }));

    return { shapes, labels };
  };
}
