"use client";
import { useCallback, useEffect, useState } from "react";

export type ClipboardStatus = "copied" | "failed";

/**
 * 写剪贴板，结果在界面上留两秒：成功是 copied；没有剪贴板权限（比如非 HTTPS）是 failed，
 * 这时怎么让用户自己复制（选中文字、弹框给出号码）由调用方决定，copy 返回是否成功。
 */
export function useClipboard() {
  const [status, setStatus] = useState<ClipboardStatus | null>(null);

  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(null), 2000);
    return () => clearTimeout(t);
  }, [status]);

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      return true;
    } catch {
      setStatus("failed");
      return false;
    }
  }, []);

  return { status, copy };
}
