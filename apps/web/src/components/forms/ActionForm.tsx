"use client";
import { useId, useState } from "react";
import { type ActionProps, reasonBody, reasonReady, useAction } from "@/lib/use-action";
import styles from "./forms.module.css";

/**
 * 「我的发布」里的一个操作（撤回……）：可能要写个原因 → 提交 → 刷新页面看结果，每处只给接口和文案。
 * 提交逻辑在 lib/use-action，管理后台的 AdminAction 是同一套参数的另一种样子。
 */
export function ActionForm({ endpoint, body = {}, label, tone = "plain", reason, confirm }: ActionProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { run, pending, error } = useAction(endpoint, body);
  const buttonClass = `btn btn-sm ${tone === "primary" ? "btn-primary" : ""} ${tone === "danger" ? styles.danger : ""}`;

  async function send() {
    if (!reason && confirm && !window.confirm(confirm)) return;
    if (!(await run(reasonBody(reason, text)))) return;
    setOpen(false);
    setText("");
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
        <button type="submit" className={buttonClass} disabled={pending || !reasonReady(reason, text)}>
          {pending ? "处理中…" : `确认${label}`}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>
          取消
        </button>
      </div>
    </form>
  );
}
