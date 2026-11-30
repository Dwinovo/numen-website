"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { type ApiError, postJson } from "@/lib/api";
import styles from "./forms.module.css";

interface Props {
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

/**
 * 后台和「我的发布」里的一个操作：通过、拒绝、下架、封禁、撤回……
 * 都是「可能要写个原因 → 提交 → 刷新页面看结果」，所以只写这一个组件，每处只给接口和文案。
 */
export function ActionForm({ endpoint, body = {}, label, tone = "plain", reason, confirm }: Props) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const buttonClass = `btn btn-sm ${tone === "primary" ? "btn-primary" : ""} ${tone === "danger" ? styles.danger : ""}`;

  async function send() {
    if (pending) return;
    if (!reason && confirm && !window.confirm(confirm)) return;
    setPending(true);
    setError(null);
    const result = await postJson(endpoint, reason ? { ...body, [reason.field ?? "reason"]: text.trim() } : body);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
    setText("");
    router.refresh();
  }

  const errorLine = error && (
    <p className={styles.error} role="alert">
      {error.message}
    </p>
  );

  if (!reason) {
    return (
      <span className={styles.action}>
        <button type="button" className={buttonClass} disabled={pending} onClick={() => void send()}>
          {pending ? "处理中…" : label}
        </button>
        {errorLine}
      </span>
    );
  }

  if (!open) {
    return (
      <button type="button" className={buttonClass} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }

  return (
    <form
      className={styles.reasonForm}
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label htmlFor={id}>{reason.label}</label>
      <textarea
        id={id}
        rows={3}
        maxLength={500}
        placeholder={reason.placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        // biome-ignore lint/a11y/noAutofocus: 点了按钮才出现的输入框，直接聚焦
        autoFocus
      />
      {errorLine}
      <div className={styles.row}>
        <button type="submit" className={buttonClass} disabled={pending || (reason.required && text.trim().length < 2)}>
          {pending ? "处理中…" : `确认${label}`}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>
          取消
        </button>
      </div>
    </form>
  );
}
