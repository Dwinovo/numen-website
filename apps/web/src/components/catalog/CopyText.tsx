"use client";
import { useCopy } from "@/components/site/useCopy";

/** 深色胶囊里的一行文字 + 复制按钮（沿用首页安装命令的样式） */
export function CopyText({ text, label, className }: { text: string; label: string; className?: string }) {
  const { ref, copy, done } = useCopy<HTMLElement>(text);
  return (
    <div className={className ? `install ${className}` : "install"}>
      <code ref={ref}>{text}</code>
      <button type="button" onClick={copy} aria-label={`复制${label}`}>
        {done ?? "复制"}
      </button>
    </div>
  );
}
