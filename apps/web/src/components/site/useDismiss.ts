"use client";
import { usePathname } from "next/navigation";
import { type RefObject, useEffect } from "react";

/**
 * 页头的下拉菜单（<details>）共用的收起规则：换了页面、点菜单外面、按 Esc 都收起；按 Esc 时焦点回到菜单按钮。
 */
export function useDismiss(ref: RefObject<HTMLDetailsElement | null>) {
  const pathname = usePathname();

  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在路径变化时收起
  useEffect(() => {
    ref.current?.removeAttribute("open");
  }, [pathname]);

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const menu = ref.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.removeAttribute("open");
    };
    const onKey = (event: KeyboardEvent) => {
      const menu = ref.current;
      if (event.key !== "Escape" || !menu?.open) return;
      menu.removeAttribute("open");
      menu.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref]);
}
