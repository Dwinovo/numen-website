"use client";
import { animate, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/**
 * 逐帧变化的进度：每帧都在变的数不进 React 状态，订阅方直接改 DOM，不触发组件重渲染。
 * 照作者主页 dwinovo.cn（dwinovo-sites 仓库 apps/home/src/lib/motion）。
 */
export interface ProgressStore {
  readonly value: number;
  set(value: number): void;
  /** 订阅后立即收到当前值；返回取消订阅 */
  subscribe(listener: (value: number) => void): () => void;
}

export function createProgressStore(initial = 0): ProgressStore {
  let value = initial;
  const listeners = new Set<(value: number) => void>();
  return {
    get value() {
      return value;
    },
    set(next) {
      if (next === value) return;
      value = next;
      for (const listener of listeners) listener(value);
    },
    subscribe(listener) {
      listeners.add(listener);
      listener(value);
      return () => listeners.delete(listener);
    },
  };
}

/** 跟随进度逐帧执行 apply：直接改 DOM，不经过 React 渲染 */
export function useProgressEffect(progress: ProgressStore, apply: (g: number) => void): void {
  const latest = useRef(apply);
  latest.current = apply;
  useEffect(() => progress.subscribe((g) => latest.current(g)), [progress]);
}

/** 轮播切换的弹簧：临界阻尼（damping = 2√stiffness），不来回晃、最快稳住，中途被打断时保留速度，约 0.8 秒落定 */
const CAROUSEL_SPRING = { type: "spring", stiffness: 90, damping: 19 } as const;

/**
 * 把一个整数位置变成连续的进度 g：位置一变，g 就沿弹簧运动过去。
 * 切换途中再点下一个，运动顺着惯性转向，不会先刹停再起步。减少动态效果时直接跳到终点。
 */
export function useSpringProgress(target: number): ProgressStore {
  const [progress] = useState(() => createProgressStore(target));
  const value = useMotionValue(target);
  const reduce = useReducedMotion() ?? false;

  useEffect(() => value.on("change", (v) => progress.set(v)), [value, progress]);

  useEffect(() => {
    if (reduce) {
      value.jump(target);
      return;
    }
    const controls = animate(value, target, CAROUSEL_SPRING);
    return () => controls.stop();
  }, [target, reduce, value]);

  return progress;
}
