"use client";
import { usePathname } from "next/navigation";
import { type RefObject, useEffect, useRef } from "react";

/** 一个能收起的弹出层：现在开着没有、怎么收、收起后焦点回到哪（打开它的按钮） */
export interface Dismissable {
  isOpen(): boolean;
  close(): void;
  trigger(): HTMLElement | null | undefined;
}

/**
 * 站上下拉菜单共用的收起规则：换了页面、点外面、按 Esc 都收起；按 Esc 时焦点回到打开它的按钮。
 * ref 是整个下拉（按钮加菜单），点在它里面不算「外面」。
 */
export function useDismiss(ref: RefObject<HTMLElement | null>, target: Dismissable) {
  const pathname = usePathname();
  // 事件监听只挂一次，读的总是最新的开关状态
  const latest = useRef(target);
  latest.current = target;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在路径变化时收起
  useEffect(() => {
    latest.current.close();
  }, [pathname]);

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const t = latest.current;
      if (t.isOpen() && !ref.current?.contains(event.target as Node)) t.close();
    };
    const onKey = (event: KeyboardEvent) => {
      const t = latest.current;
      if (event.key !== "Escape" || !t.isOpen()) return;
      t.close();
      t.trigger()?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref]);
}
