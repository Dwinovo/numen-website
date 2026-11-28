"use client";
import { useEffect, useRef } from "react";
import { mount } from "./game/engine";

/** 游戏内界面演示的挂载点。里面的 DOM 全由 engine 生成，React 只负责挂上和卸载 */
export function GameDemo() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return mount(el);
  }, []);

  return (
    <div
      className="game"
      ref={ref}
      role="img"
      aria-label="游戏内界面演示：玩家在聊天面板里让同伴 Ember 做桶、砍树，Ember 列出步骤，砍树前先请求许可"
    />
  );
}
