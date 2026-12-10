"use client";
import { useReducedMotion } from "motion/react";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useInView } from "./useInView";

/**
 * 轮播的三件事：当前是第几项（含自动播放）、什么时候该自动播放、键盘和触屏怎么翻页，
 * 由 useCarouselStage 组装成一个轮播区块直接用。
 * 照作者主页 dwinovo.cn 的轮播（dwinovo-sites 仓库 apps/home/src/lib/carousel）。
 */

export interface CarouselStage {
  /** 给轮播区块的根元素：自动播放看它在不在视口、有没有悬停和焦点，键盘和触屏翻页也挂在它上面 */
  rootRef: RefObject<HTMLElement | null>;
  /** 自动播放是否在走 */
  playing: boolean;
  /** 自动播放间隔（毫秒） */
  interval: number;
  index: number;
  /** 不回绕的位置，过渡动画跟着它走（见 useCarousel） */
  position: number;
  next: () => void;
  prev: () => void;
  goTo: (index: number) => void;
}

/** 一个完整的轮播区块：自动播放（看得见、没在操作时才播）+ 切换 + 键盘和触屏翻页 */
export function useCarouselStage({ count, interval }: { count: number; interval: number }): CarouselStage {
  const rootRef = useRef<HTMLElement>(null);
  const playing = useAutoplayGate(rootRef);
  const carousel = useCarousel({ count, interval, autoplay: playing });
  useCarouselInput(rootRef, carousel.prev, carousel.next);
  return { rootRef, playing, interval, ...carousel };
}

/**
 * 当前项与切换：上一个 / 下一个 / 跳到第几个，外加自动播放。
 * 任何一次切换（手动或自动）都会重新计时，点了按钮不会紧接着又被自动切走。
 */
export function useCarousel({ count, interval, autoplay }: { count: number; interval: number; autoplay: boolean }) {
  // 每次切换都换一个新对象（跳到同一项也算一次操作），自动播放的计时跟着它重来。
  // position 是不回绕的位置：一直「下一个」就一直加 1，过渡动画跟着它走，从最后一项到第一项也只往前一步
  const [state, setState] = useState({ index: 0, position: 0 });

  const goTo = useCallback(
    (target: number) => setState((s) => ({ index: target, position: s.position + target - s.index })),
    [],
  );
  const step = useCallback(
    (delta: number) =>
      setState((s) => ({ index: (((s.index + delta) % count) + count) % count, position: s.position + delta })),
    [count],
  );
  const next = useCallback(() => step(1), [step]);
  const prev = useCallback(() => step(-1), [step]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: state 换了就是切换过一次，要重新计时
  useEffect(() => {
    if (!autoplay || count < 2) return;
    const timer = window.setTimeout(next, interval);
    return () => window.clearTimeout(timer);
  }, [autoplay, interval, count, next, state]);

  return { index: state.index, position: state.position, next, prev, goTo };
}

/**
 * 自动播放的开关：区块有一半在视口里、页面在前台、鼠标没悬停、键盘焦点不在里面、没要求减少动态效果，才播。
 * 悬停和聚焦时暂停，让人能安心看完，操作按钮时也不会被切走。
 */
export function useAutoplayGate(root: RefObject<HTMLElement | null>): boolean {
  const reduce = useReducedMotion() ?? false;
  const inView = useInView(root, 0.5);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const enter = (e: PointerEvent) => e.pointerType === "mouse" && setHovered(true);
    const leave = () => setHovered(false);
    const focusIn = () => setFocused(true);
    const focusOut = (e: FocusEvent) => {
      if (!el.contains(e.relatedTarget as Node | null)) setFocused(false);
    };
    const visibility = () => setPageVisible(document.visibilityState === "visible");
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("focusin", focusIn);
    el.addEventListener("focusout", focusOut);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("focusin", focusIn);
      el.removeEventListener("focusout", focusOut);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [root]);

  return inView && pageVisible && !hovered && !focused && !reduce;
}

/** 横向滑动超过这个距离（px）且明显偏横向，才算一次翻页 */
const SWIPE_DISTANCE = 48;

/** 键盘与触屏翻页：焦点在区块里时按左右方向键；触屏上左右滑动 */
export function useCarouselInput(root: RefObject<HTMLElement | null>, prev: () => void, next: () => void) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
      else return;
      e.preventDefault();
    };
    let start: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") start = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) next();
      else prev();
    };
    const onCancel = () => {
      start = null;
    };
    el.addEventListener("keydown", onKey);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onCancel);
    return () => {
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onCancel);
    };
  }, [root, prev, next]);
}
