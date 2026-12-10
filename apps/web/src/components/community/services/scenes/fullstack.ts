import {
  ACCENT,
  circle,
  cubicPoint,
  easeBack,
  easeInOut,
  easeOut,
  type Frame,
  guide,
  INK,
  type Label,
  PAPER,
  progress,
  roundRect,
  type Scene,
  type Shape,
  solid,
  stroke,
  text,
} from "./draw";

export interface FullstackSceneText {
  service: string;
  database: string;
  deployed: string;
}

type Point = readonly [number, number];
type Curve = readonly [Point, Point, Point, Point];

const WIRES: readonly Curve[] = [
  [
    [540, 200],
    [610, 200],
    [640, 130],
    [700, 130],
  ],
  [
    [540, 250],
    [610, 250],
    [640, 210],
    [700, 210],
  ],
  [
    [950, 130],
    [1000, 130],
    [1010, 190],
    [1060, 190],
  ],
];

const SPARK_Y = [240, 232, 236, 222, 226, 208, 212, 194, 188, 172];

/** 全栈：前端画出来，服务起起来，数据库落地，API 接通，部署上线，监控在跑 */
export function fullstackScene(copy: FullstackSceneText): Scene {
  const sparkline = SPARK_Y.map((y, i) => `${i ? "L" : "M"}${130 + i * 40} ${y}`).join(" ");

  return (t): Frame => {
    const shapes: Shape[] = [];
    const labels: Label[] = [];

    // 前端界面
    shapes.push(stroke(roundRect(80, 60, 460, 340, 14), easeInOut(progress(t, 0.2, 1.2))));
    shapes.push(guide("M80 100H540", progress(t, 0.9, 1.3)));
    [104, 124, 144].forEach((x, i) => {
      shapes.push(solid(circle(x, 80, 5), INK, 0.3 * progress(t, 1 + i * 0.08, 1.2 + i * 0.08)));
    });
    shapes.push(
      stroke("M110 126H190M400 126H430M445 126H475M490 126H510", progress(t, 1.1, 1.6), {
        width: 2,
        strokeOpacity: 0.5,
      }),
    );
    shapes.push(guide(roundRect(110, 150, 400, 120, 8), easeInOut(progress(t, 1.2, 1.8))));
    [110, 246, 382].forEach((x, i) => {
      shapes.push(guide(roundRect(x, 290, 128, 86, 8), easeInOut(progress(t, 1.6 + i * 0.2, 2.2 + i * 0.2))));
    });

    // 后端服务，上线后指示灯轮流闪
    labels.push(text(825, 84, copy.service, progress(t, 2.6, 3), { anchor: "middle", size: 17 }));
    [100, 180, 260].forEach((y, i) => {
      const p = easeOut(progress(t, 2.2 + i * 0.3, 2.8 + i * 0.3));
      const yy = y - (1 - p) * 40;
      const blink = t > 8.6 && Math.floor((t - 8.6) * 2) % 3 === i;
      const shown = p > 0 ? 1 : 0;
      shapes.push(solid(roundRect(700, yy, 250, 60, 12), PAPER, p));
      shapes.push(stroke(roundRect(700, yy, 250, 60, 12), shown, { opacity: p }));
      shapes.push(solid(circle(726, yy + 30, 7), blink ? ACCENT : INK, (blink ? 1 : 0.3) * p));
      shapes.push(
        stroke(`M748 ${yy + 24}H860M748 ${yy + 38}H820`, shown, { width: 2, strokeOpacity: 0.35, opacity: p }),
      );
    });

    // 数据库
    const db = easeInOut(progress(t, 4, 4.8));
    shapes.push(stroke("M1060 130A60 18 0 1 0 1180 130A60 18 0 1 0 1060 130Z", db));
    shapes.push(stroke("M1060 130V250A60 18 0 0 0 1180 250V130", db));
    shapes.push(stroke("M1060 190A60 18 0 0 0 1180 190", progress(t, 4.6, 5), { width: 2, strokeOpacity: 0.4 }));
    labels.push(text(1120, 300, copy.database, progress(t, 4.6, 5), { anchor: "middle", size: 17 }));

    // API 连线，数据点来回流动
    WIRES.forEach((c, i) => {
      shapes.push(
        guide(`M${c[0]} C${c[1]} ${c[2]} ${c[3]}`, easeInOut(progress(t, 5.4 + i * 0.2, 6.1 + i * 0.2)), {
          strokeOpacity: 0.4,
        }),
      );
      if (t > 6.1) {
        for (let k = 0; k < 2; k++) {
          let u = ((t - 6.1) * 0.5 + k / 2 + i * 0.13) % 1;
          if (i === 1) u = 1 - u;
          const [x, y] = cubicPoint(c, u);
          shapes.push(solid(circle(x, y, 6), ACCENT, progress(t, 6.1, 6.4) * Math.sin(Math.PI * u)));
        }
      }
    });
    labels.push(text(620, 112, "API", progress(t, 6, 6.4), { anchor: "middle", size: 17 }));

    // 部署上云
    shapes.push(stroke("M825 334V394", easeInOut(progress(t, 7, 7.4)), { width: 2 }));
    shapes.push(stroke("M813 382L825 394L837 382", progress(t, 7.3, 7.5), { width: 2 }));
    shapes.push(
      stroke(
        "M772 474H878A24 24 0 0 0 872 426A34 34 0 0 0 806 414A26 26 0 0 0 772 474Z",
        easeInOut(progress(t, 7.2, 8)),
      ),
    );
    labels.push(text(905, 460, copy.deployed, progress(t, 7.9, 8.2), { size: 17 }));

    // 监控曲线，末端一个脉冲点
    shapes.push(stroke(sparkline, easeInOut(progress(t, 8.6, 9.8))));
    const pulse = progress(t, 9.6, 9.9);
    if (pulse > 0) {
      shapes.push(solid(circle(490, 172, Math.max(0.01, 7 * easeBack(pulse))), ACCENT, 1));
      const r = (t * 18) % 22;
      shapes.push(stroke(circle(490, 172, 7 + r), 1, { stroke: ACCENT, width: 2, strokeOpacity: 0.5 * (1 - r / 22) }));
    }

    return { shapes, labels };
  };
}
