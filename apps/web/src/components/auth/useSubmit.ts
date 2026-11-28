"use client";
import { useState } from "react";
import type { ApiError, ApiResult } from "@/lib/api";

/** 表单提交状态：提交中禁用按钮，失败时留下错误给页面显示。 */
export function useSubmit<T>(action: () => Promise<ApiResult<T>>, onSuccess: (data: T) => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await action();
    setPending(false);
    if (result.ok) onSuccess(result.data);
    else setError(result.error);
  }

  return { pending, error, setError, submit };
}
