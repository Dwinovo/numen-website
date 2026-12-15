"use client";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

/** 密码框的明文 / 密文切换：给输入框的 type，和切换用的状态 */
export function usePasswordReveal() {
  const [shown, setShown] = useState(false);
  return { shown, type: shown ? "text" : "password", toggle: () => setShown((s) => !s) } as const;
}

/** 密码框右边的眼睛。放在 <label> 外面，否则它的名字（「显示密码」）会混进输入框的名字里 */
export function RevealButton({
  shown,
  onToggle,
  className,
}: {
  shown: boolean;
  onToggle: () => void;
  className?: string | undefined;
}) {
  const Icon = shown ? EyeOff : Eye;
  return (
    <button
      type="button"
      className={className}
      aria-label={shown ? "隐藏密码" : "显示密码"}
      aria-pressed={shown}
      onClick={onToggle}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
