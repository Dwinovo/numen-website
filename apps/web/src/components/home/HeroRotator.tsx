"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cssVars } from "./css-vars";

/** 多久换一个词 */
const INTERVAL_MS = 3200;

/**
 * 标题中间轮换的词（「个人 ___ 智能体」，照 MausBot 首页的做法）：旧词直接换掉，新词逐字从下面升上来、淡入，
 * 外框宽度平滑过渡到新词的宽度（先用一份看不见的副本量出每个词多宽）。
 * 只给眼睛看，读屏读的是完整的标题；要求减少动态效果时停在第一个词。页面在后台时不换。
 */
export function HeroRotator({ words }: { words: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [width, setWidth] = useState<number>();
  const sizerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (words.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setAnimate(true);
      setIndex((i) => (i + 1) % words.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [words.length]);

  // 量出当前这个词的宽度；字体换上、窗口变化时字宽会变，所以每次换词都重新量
  useLayoutEffect(() => {
    const el = sizerRef.current?.children[index];
    if (el instanceof HTMLElement) setWidth(el.getBoundingClientRect().width);
  }, [index]);

  const word = words[index] ?? "";
  return (
    <span className="hero-swap-line" aria-hidden="true">
      <span className="hero-swap" style={width ? { width } : undefined}>
        <span className="hero-swap-word" data-in={animate || undefined} key={index}>
          {[...word].map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 同一个词里的字可能重复，顺序就是身份
            <span style={cssVars({ "--i": i })} key={i}>
              {c}
            </span>
          ))}
        </span>
      </span>
      <span className="hero-swap-sizer" ref={sizerRef}>
        {words.map((w) => (
          <span className="hero-swap-word" key={w}>
            {w}
          </span>
        ))}
      </span>
    </span>
  );
}
