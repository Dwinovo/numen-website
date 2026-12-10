import {
  ACCENT,
  circle,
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

export interface FdeSceneText {
  /** 小人走进公司时的标注 */
  onsite: string;
  /** 业务流程的四个环节，第三个是瓶颈 */
  stages: readonly [string, string, string, string];
  bottleneck: string;
  daily: string;
}

/** FDE：走进一家公司，理清流程，找到瓶颈，接入 AI，最后每天在跑 */
export function fdeScene(copy: FdeSceneText): Scene {
  return (t): Frame => {
    const shapes: Shape[] = [];
    const labels: Label[] = [];

    // 公司大楼和窗户
    shapes.push(stroke(roundRect(80, 150, 170, 230, 12), easeInOut(progress(t, 0.1, 0.9))));
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const k = r * 3 + c;
        shapes.push(
          solid(
            roundRect(104 + c * 44, 176 + r * 46, 30, 26, 4),
            INK,
            0.12 * progress(t, 0.6 + k * 0.04, 0.9 + k * 0.04),
          ),
        );
      }
    }

    // 走进去的小人
    const px = lerp(20, 315, easeInOut(progress(t, 0.8, 1.8)));
    if (t > 0.8) {
      shapes.push(solid(circle(px, 330, 9), INK, 1));
      shapes.push(stroke(`M${px - 14} 364Q${px} 342 ${px + 14} 364`, 1));
    }
    labels.push(text(315, 300, copy.onsite, progress(t, 1.6, 2), { anchor: "middle", size: 17 }));

    // 业务流程
    const nodeX = [480, 660, 840, 1020];
    nodeX.forEach((cx, i) => {
      const hot = i === 2 ? progress(t, 4.4, 4.8) : 0;
      shapes.push(solid(roundRect(cx - 60, 228, 120, 64, 12), ACCENT, 0.12 * hot));
      shapes.push(
        stroke(roundRect(cx - 60, 228, 120, 64, 12), easeInOut(progress(t, 2 + i * 0.25, 2.6 + i * 0.25)), {
          stroke: hot > 0.5 ? ACCENT : INK,
        }),
      );
      labels.push(
        text(cx, 267, copy.stages[i] ?? "", progress(t, 2.4 + i * 0.25, 2.8 + i * 0.25), {
          anchor: "middle",
          size: 20,
          fillOpacity: 0.75,
        }),
      );
      if (i < 3)
        shapes.push(
          guide(`M${cx + 60} 260H${cx + 120}`, progress(t, 2.6 + i * 0.25, 3 + i * 0.25), { strokeOpacity: 0.4 }),
        );
    });

    // 放大镜扫过，找到瓶颈
    const mx = lerp(480, 840, easeInOut(progress(t, 3.8, 4.4)));
    const mo = progress(t, 3.8, 4) * (1 - progress(t, 5.2, 5.5));
    shapes.push(stroke(circle(mx + 40, 196, 22), 1, { width: 2, opacity: mo }));
    shapes.push(stroke(`M${mx + 56} 212L${mx + 70} 226`, 1, { width: 3, opacity: mo }));
    labels.push(
      text(840, 334, copy.bottleneck, progress(t, 4.6, 5) * (1 - progress(t, 6, 6.3)), {
        anchor: "middle",
        size: 17,
        fill: ACCENT,
        fillOpacity: 1,
      }),
    );

    // 接入 AI
    shapes.push(solid(roundRect(805, 96, 70, 48, 10), PAPER, progress(t, 5.4, 5.6)));
    shapes.push(stroke(roundRect(805, 96, 70, 48, 10), easeInOut(progress(t, 5.4, 6))));
    labels.push(text(840, 128, "AI", progress(t, 5.8, 6.1), { anchor: "middle", size: 20, fillOpacity: 0.9 }));
    shapes.push(stroke("M893 110l6 7l12 -14", progress(t, 6.3, 6.6), { stroke: ACCENT, width: 3 }));
    shapes.push(stroke("M840 144V228", easeInOut(progress(t, 7, 7.5)), { stroke: ACCENT, width: 2 }));
    if (t > 7.5) {
      const u = ((t - 7.5) * 1.2) % 1;
      shapes.push(solid(circle(840, lerp(146, 226, u), 5), ACCENT, progress(t, 7.5, 7.8) * Math.sin(Math.PI * u)));
    }

    // 每天在跑
    shapes.push(guide("M1080 260H1144", progress(t, 8.4, 8.8), { strokeOpacity: 0.4 }));
    shapes.push(stroke(circle(1170, 260, 26), easeInOut(progress(t, 8.5, 9))));
    if (t > 8.8) {
      for (let k = 0; k < 4; k++) {
        const u = ((t - 8.8) * 0.45 + k / 4) % 1;
        shapes.push(
          solid(
            circle(lerp(420, 1150, u), 260, 6),
            k % 2 ? INK : ACCENT,
            progress(t, 8.8, 9.1) * Math.min(1, Math.sin(Math.PI * u) * 2),
          ),
        );
      }
    }
    const count = t > 8.8 ? Math.floor((t - 8.8) * 4) : 0;
    labels.push(text(1170, 268, String(count), progress(t, 9, 9.3), { anchor: "middle", size: 20, fillOpacity: 0.9 }));
    labels.push(text(1170, 322, copy.daily, progress(t, 9, 9.3), { anchor: "middle", size: 17 }));

    return { shapes, labels };
  };
}
