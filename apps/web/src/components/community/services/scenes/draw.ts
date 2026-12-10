/**
 * 线条动画的绘图原语。每个场景都是 t（秒）→ Frame 的纯函数，Frame 只描述「这一帧画什么」，
 * 怎么画进页面由 scene-renderer.ts 负责。坐标系是 1280 × 536 的 viewBox。
 */

export const INK = "#171717";
export const ACCENT = "#3B82F6";
export const PAPER = "#FFFFFF";

export interface Shape {
  d: string;
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeOpacity: number;
  opacity: number;
  /** 以 pathLength=1 计的虚线，描线动画靠它和 dashOffset */
  dashArray: string;
  dashOffset: number;
}

export interface Label {
  x: number;
  y: number;
  text: string;
  opacity: number;
  anchor: "start" | "middle" | "end";
  size: number;
  fill: string;
  fillOpacity: number;
}

export interface Frame {
  shapes: Shape[];
  labels: Label[];
}

/** 一个场景：给定时刻，画出这一帧 */
export type Scene = (t: number) => Frame;

// ── 数值 ──────────────────────────────────────────────

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** t 在 [a, b] 里走到了几成 */
export const progress = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
export const easeOut = (p: number) => 1 - (1 - p) ** 3;
/**
 * 透明度的平滑曲线（smoothstep）：0、1 两端不变，起步和收尾变柔。
 * 场景里的淡入淡出多是线性的进度值，直接用会显得生硬，统一在图元这一层过一遍。
 */
export const soften = (p: number) => {
  const x = clamp01(p);
  return x * x * (3 - 2 * x);
};
export const easeBack = (p: number) => (p <= 0 ? 0 : 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2);

type Point = readonly [number, number];

/** 三次贝塞尔上 u 处的点 */
export function cubicPoint(c: readonly [Point, Point, Point, Point], u: number): Point {
  const mix = (a: Point, b: Point): Point => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  const a = mix(c[0], c[1]);
  const b = mix(c[1], c[2]);
  const d = mix(c[2], c[3]);
  return mix(mix(a, b), mix(b, d));
}

// ── 路径 ──────────────────────────────────────────────

export function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  return (
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}` +
    `A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
}

export function circle(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}

// ── 图元 ──────────────────────────────────────────────

interface StrokeOptions {
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  width?: number;
  strokeOpacity?: number;
  opacity?: number;
  /** 固定虚线（如旋转的虚线圈）；给了就不再做描线动画 */
  dash?: string;
  dashOffset?: number;
}

/** 描线：p 从 0 到 1 把轮廓画出来；p 为 0 时不显示 */
export function stroke(d: string, p: number, o: StrokeOptions = {}): Shape {
  return {
    d,
    fill: o.fill ?? "none",
    fillOpacity: o.fillOpacity ?? 1,
    stroke: o.stroke ?? INK,
    strokeWidth: o.width ?? 2.5,
    strokeOpacity: o.strokeOpacity ?? 1,
    opacity: (o.opacity ?? 1) * (p > 0 ? 1 : 0),
    dashArray: o.dash ?? "1 1",
    dashOffset: o.dashOffset ?? (o.dash ? 0 : 1 - clamp01(p)),
  };
}

/** 细的辅助线：描线动画，颜色更淡 */
export function guide(d: string, p: number, o: StrokeOptions = {}): Shape {
  return stroke(d, p, { width: 2, strokeOpacity: 0.25, ...o });
}

/** 实心填充 */
export function solid(d: string, color: string, opacity: number): Shape {
  return {
    d,
    fill: color,
    fillOpacity: 1,
    stroke: "none",
    strokeWidth: 0,
    strokeOpacity: 0,
    opacity: soften(opacity),
    dashArray: "none",
    dashOffset: 0,
  };
}

interface LabelOptions {
  anchor?: Label["anchor"];
  size?: number;
  fill?: string;
  fillOpacity?: number;
}

export function text(x: number, y: number, content: string, opacity: number, o: LabelOptions = {}): Label {
  return {
    x,
    y,
    text: content,
    opacity: soften(opacity),
    anchor: o.anchor ?? "start",
    size: o.size ?? 19,
    fill: o.fill ?? INK,
    fillOpacity: o.fillOpacity ?? 0.55,
  };
}
