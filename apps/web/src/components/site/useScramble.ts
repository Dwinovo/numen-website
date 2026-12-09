"use client";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** 还没定下来的字符从这里面随机挑（文件名里会出现的字符） */
const GLYPHS = "abcdefghijklmnopqrstuvwxyz0123456789-.";
/** 每个字符定下来要的时间，和最短的总时长 */
const MS_PER_CHAR = 30;
const MIN_MS = 260;

/**
 * 文字变了时「现场生成」新文字：和旧文字相同的开头不动，后面的字符先乱跳，再从左往右一个个定下来。
 * 适合等宽字体的短文字（如文件名），字符宽度不变，乱跳时不抖。系统设了减少动态效果就直接换。
 * 返回此刻要显示的文字；乱跳的那几帧读屏软件不该读，调用方另外放一份真实文字给它。
 */
export function useScramble(text: string) {
  const [shown, setShown] = useState(text);
  const from = useRef(text);
  const reduce = useReducedMotion();
  useEffect(() => {
    const start = from.current;
    from.current = text;
    if (reduce || start === text) {
      setShown(text);
      return;
    }
    let keep = 0;
    while (keep < Math.min(start.length, text.length) && start[keep] === text[keep]) keep++;
    const span = text.length - keep;
    const duration = Math.max(MIN_MS, span * MS_PER_CHAR);
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const settled = keep + Math.floor(span * progress);
      let next = text.slice(0, settled);
      for (let i = settled; i < text.length; i++) next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, reduce]);
  return shown;
}
