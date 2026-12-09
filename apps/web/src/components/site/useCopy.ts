"use client";
import { useEffect, useRef, useState } from "react";

/**
 * 复制一段文字：点了写进剪贴板，按钮上显示「已复制」两秒。没有剪贴板权限（比如非 HTTPS）时
 * 改为选中 ref 指着的那段文字，让用户自己复制，显示「已选中」。
 * ref 给显示这段文字的元素；done 是要在按钮上替换显示的提示，没在提示时是 null。
 */
export function useCopy<T extends HTMLElement>(text: string) {
  const [done, setDone] = useState<string | null>(null);
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 2000);
    return () => clearTimeout(t);
  }, [done]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone("已复制");
    } catch {
      const el = ref.current;
      const sel = window.getSelection();
      if (el && sel) {
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      setDone("已选中");
    }
  };

  return { ref, copy, done };
}
