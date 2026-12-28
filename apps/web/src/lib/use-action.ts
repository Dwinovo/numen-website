"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type ApiError, postJson } from "@/lib/api";

/** 一个操作的样子：前台的 ActionForm 和后台的 AdminAction 收一样的参数 */
export interface ActionProps {
  /** 提交到哪个接口（POST JSON） */
  endpoint: string;
  /** 固定带上的字段 */
  body?: Record<string, unknown>;
  /** 按钮上的字 */
  label: string;
  tone?: "primary" | "danger" | "plain";
  /** 要写原因时给出：先点按钮展开输入框，原因作为 body[field] 提交（默认 reason） */
  reason?: { label: string; placeholder?: string; required: boolean; field?: string };
  /** 不写原因的操作，点了先弹确认 */
  confirm?: string;
}

/** 原因怎么并进提交的内容 */
export const reasonBody = (reason: ActionProps["reason"], text: string) =>
  reason ? { [reason.field ?? "reason"]: text.trim() } : {};

/** 原因写够了没有：必填的至少两个字 */
export const reasonReady = (reason: ActionProps["reason"], text: string) =>
  !reason?.required || text.trim().length >= 2;

/**
 * 后台和「我的发布」里的一个操作（通过、拒绝、下架、封禁、撤回……）的提交逻辑：POST JSON → 成功后刷新页面看结果。
 * 前台的 ActionForm 和后台的 AdminAction 只是两种样子，都用这一份
 */
export function useAction(endpoint: string, body: Record<string, unknown>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  /** 提交，extra 并进 body（比如原因）。成功返回 true */
  async function run(extra: Record<string, unknown> = {}): Promise<boolean> {
    if (pending) return false;
    setPending(true);
    setError(null);
    const result = await postJson(endpoint, { ...body, ...extra });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    router.refresh();
    return true;
  }

  return { run, pending, error, clearError: () => setError(null) };
}
