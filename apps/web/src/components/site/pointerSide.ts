import type { MouseEvent } from "react";

export type Side = "top" | "right" | "bottom" | "left";

const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];

/** 每条边朝外的单位向量（x 向右、y 向下） */
export const SIDE_VECTOR: Record<Side, readonly [x: number, y: number]> = {
  top: [0, -1],
  right: [1, 0],
  bottom: [0, 1],
  left: [-1, 0],
};

/**
 * 鼠标从元素的哪条边进来（或出去）：方向感知悬停用（照 Aceternity UI 的 Direction Aware Hover）。
 * 宽图先按比例压成正方形再算角度，四条边才均分。
 */
export function pointerSide(event: MouseEvent<Element>): Side {
  const { width: w, height: h, left, top } = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - left - (w / 2) * (w > h ? h / w : 1);
  const y = event.clientY - top - (h / 2) * (h > w ? w / h : 1);
  return SIDES[Math.round(Math.atan2(y, x) / (Math.PI / 2) + 5) % 4] ?? "left";
}
