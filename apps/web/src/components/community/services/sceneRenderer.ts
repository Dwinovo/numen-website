/**
 * 把 Frame 画到 <canvas> 上的渲染器。
 *
 * 为什么不用 SVG：动画每帧都在变，SVG 节点和面板底色同在一个图层里，每帧都要把整块面板重新光栅化，
 * 高刷屏上 GPU 跟不上。<canvas> 是独立的 GPU 纹理，逐帧重画只影响它自己，也没有 DOM 的样式、布局开销。
 *
 * 场景仍按 SVG 语义描述（路径字符串、pathLength = 1 的虚线描线），这里负责换算：
 * 路径用 Path2D 直接解析；描线进度要用到路径的真实长度，借一个不挂到页面上的 SVGPathElement 量一次并缓存。
 */
import type { Frame, Label, Shape } from "./scenes";

/** 场景坐标系，与 scenes/draw.ts 一致 */
export const SCENE_WIDTH = 1280;
export const SCENE_HEIGHT = 536;

const SVG_NS = "http://www.w3.org/2000/svg";
/** 缓存上限：场景里的静态路径加上一轮动画里出现过的动态路径，几百条足够 */
const CACHE_LIMIT = 600;

function boundedCache<V>(create: (key: string) => V) {
  const map = new Map<string, V>();
  return (key: string): V => {
    let value = map.get(key);
    if (value === undefined) {
      if (map.size >= CACHE_LIMIT) map.delete(map.keys().next().value!);
      value = create(key);
      map.set(key, value);
    }
    return value;
  };
}

const pathOf = boundedCache((d) => new Path2D(d));

let measurer: SVGPathElement | undefined;
const lengthOf = boundedCache((d) => {
  measurer ??= document.createElementNS(SVG_NS, "path");
  measurer.setAttribute("d", d);
  return measurer.getTotalLength();
});

const TEXT_ALIGN: Record<Label["anchor"], CanvasTextAlign> = { start: "left", middle: "center", end: "right" };

function drawShape(ctx: CanvasRenderingContext2D, s: Shape, alpha: number): void {
  const opacity = alpha * s.opacity;
  if (opacity <= 0) return;
  const path = pathOf(s.d);

  if (s.fill !== "none" && s.fillOpacity > 0) {
    ctx.globalAlpha = opacity * s.fillOpacity;
    ctx.fillStyle = s.fill;
    ctx.fill(path);
  }

  if (s.stroke === "none" || s.strokeWidth <= 0 || s.strokeOpacity <= 0) return;
  // 虚线按 pathLength = 1 描述；'1 1' 且偏移为 0 就是完整实线，不用量长度
  const solid = s.dashArray === "none" || (s.dashArray === "1 1" && s.dashOffset <= 0);
  if (solid) {
    ctx.setLineDash([]);
  } else {
    if (s.dashArray === "1 1" && s.dashOffset >= 1) return; // 还没开始描
    const length = lengthOf(s.d);
    ctx.setLineDash(s.dashArray.split(/[\s,]+/).map((v) => Number(v) * length));
    ctx.lineDashOffset = s.dashOffset * length;
  }
  ctx.globalAlpha = opacity * s.strokeOpacity;
  ctx.strokeStyle = s.stroke;
  ctx.lineWidth = s.strokeWidth;
  ctx.stroke(path);
}

function drawLabel(ctx: CanvasRenderingContext2D, l: Label, alpha: number, fontFamily: string): void {
  const opacity = alpha * l.opacity * l.fillOpacity;
  if (opacity <= 0 || !l.text) return;
  ctx.globalAlpha = opacity;
  ctx.fillStyle = l.fill;
  ctx.font = `${l.size}px ${fontFamily}`;
  ctx.textAlign = TEXT_ALIGN[l.anchor];
  ctx.fillText(l.text, l.x, l.y);
}

export interface SceneRenderer {
  render(frame: Frame, opacity: number): void;
  /** 画布尺寸或像素密度变了，重设分辨率并重画上一帧 */
  resize(): void;
  destroy(): void;
}

/** oversample：画布会被 CSS 放大显示时的最大倍数，分辨率按它多备，放大后仍然清晰 */
export function createSceneRenderer(canvas: HTMLCanvasElement, oversample = 1): SceneRenderer {
  const ctx = canvas.getContext("2d");
  // 字体取 CSS 里的场景字体（英文等宽、中文黑体）
  const fontFamily = getComputedStyle(canvas).fontFamily || "monospace";
  let last: { frame: Frame; opacity: number } | undefined;

  const paint = () => {
    if (!ctx || !last) return;
    const scale = canvas.width / SCENE_WIDTH;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const shape of last.frame.shapes) drawShape(ctx, shape, last.opacity);
    for (const label of last.frame.labels) drawLabel(ctx, label, last.opacity, fontFamily);
  };

  const resize = () => {
    const width = Math.round(canvas.clientWidth * window.devicePixelRatio * oversample);
    if (!width || width === canvas.width) return;
    canvas.width = width;
    canvas.height = Math.round((width * SCENE_HEIGHT) / SCENE_WIDTH);
    paint();
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  // 场景字体加载完之前画的字会用后备字体，加载完补画一次
  void document.fonts?.ready.then(paint);

  return {
    render(frame, opacity) {
      last = { frame, opacity };
      paint();
    },
    resize,
    destroy: () => observer.disconnect(),
  };
}
