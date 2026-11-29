"use client";
import { useEffect, useRef, useState } from "react";

/** 深色胶囊里的一行文字 + 复制按钮（沿用首页安装命令的样式） */
export function CopyText({ text, label, className }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState<string | null>(null);
  const codeRef = useRef<HTMLElement>(null);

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
      // 没有剪贴板权限（比如非 HTTPS）时选中文字，让用户自己复制
      const code = codeRef.current;
      const sel = window.getSelection();
      if (code && sel) {
        const range = document.createRange();
        range.selectNodeContents(code);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      setDone("已选中");
    }
  };

  return (
    <div className={className ? `install ${className}` : "install"}>
      <code ref={codeRef}>{text}</code>
      <button type="button" onClick={copy} aria-label={`复制${label}`}>
        {done ?? "复制"}
      </button>
    </div>
  );
}
