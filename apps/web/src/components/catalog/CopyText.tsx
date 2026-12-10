"use client";
import { useRef } from "react";
import { useClipboard } from "@/components/site/useClipboard";

/** 选中元素里的全部文字，复制不了时让用户自己按 Ctrl+C */
function selectContents(el: HTMLElement | null) {
  const sel = window.getSelection();
  if (!el || !sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  sel.removeAllRanges();
  sel.addRange(range);
}

const STATUS_LABEL = { copied: "已复制", failed: "已选中" } as const;

/** 深色胶囊里的一行文字 + 复制按钮（沿用首页安装命令的样式）。复制不了就选中这行文字 */
export function CopyText({ text, label, className }: { text: string; label: string; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const { status, copy } = useClipboard();
  const onCopy = async () => {
    if (!(await copy(text))) selectContents(ref.current);
  };
  return (
    <div className={className ? `install ${className}` : "install"}>
      <code ref={ref}>{text}</code>
      <button type="button" onClick={onCopy} aria-label={`复制${label}`}>
        {status ? STATUS_LABEL[status] : "复制"}
      </button>
    </div>
  );
}
