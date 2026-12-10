"use client";
import { type RefObject, useEffect, useState } from "react";

/** 元素是否在视口里（露出 threshold 那么多才算）。用来让动画、自动播放只在看得见时进行 */
export function useInView(target: RefObject<Element | null>, threshold = 0.2): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { threshold });
    observer.observe(el);
    return () => observer.disconnect();
  }, [target, threshold]);
  return inView;
}
