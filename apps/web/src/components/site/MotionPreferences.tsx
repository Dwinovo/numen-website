"use client";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * 全站的 Motion 设置：用户在系统里要求减少动态效果时，Motion 的位移、缩放动画都不播，只保留淡入淡出。
 * CSS 动画由 site.css 里的 prefers-reduced-motion 规则关掉，这里管用 JS 播的那部分。
 */
export function MotionPreferences({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
