"use client";
import { useId, useState } from "react";
import { openAuth } from "@/components/auth/auth-dialog";
import { Dialog } from "@/components/site/Dialog";
import { type ApiError, postJson } from "@/lib/api";
import styles from "./engagement.module.css";

export interface ReportReasonOption {
  key: string;
  label: string;
}

interface Props {
  /** 举报哪条内容 */
  target: { type: string; id: string };
  reasons: readonly ReportReasonOption[];
  /** 按钮上的字，默认「举报」 */
  label?: string;
}

/** 举报任意一种内容：选原因、可选补充说明，提交后由审核员处理 */
export function ReportButton({ target, reasons, label = "举报" }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState(false);

  const close = () => {
    setOpen(false);
    setError(null);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || !reason) return;
    setPending(true);
    setError(null);
    const result = await postJson("/api/moderation/reports", { target, reason, detail: detail.trim() });
    setPending(false);
    if (result.ok) setDone(true);
    else setError(result.error);
  }

  return (
    <>
      <button
        type="button"
        className={styles.linkButton}
        onClick={() => {
          // 每次打开都是一张新的举报单
          setReason("");
          setDetail("");
          setError(null);
          setDone(false);
          setOpen(true);
        }}
      >
        {label}
      </button>
      {open && (
        <Dialog title="举报" onClose={close}>
          {done ? (
            <>
              <p className="sub">收到了，我们会尽快处理。处理结果不会单独通知。</p>
              <button type="button" className="btn btn-primary" onClick={close}>
                好的
              </button>
            </>
          ) : error?.code === "request.unauthorized" ? (
            <>
              <p className="sub">登录后才能举报。</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  close();
                  openAuth();
                }}
              >
                去登录
              </button>
            </>
          ) : (
            <form className={styles.reportForm} onSubmit={submit}>
              <fieldset className={styles.reasons}>
                <legend className="vh">举报原因</legend>
                {reasons.map((r) => (
                  <label key={r.key}>
                    <input
                      type="radio"
                      name={`${id}-reason`}
                      value={r.key}
                      checked={reason === r.key}
                      onChange={() => setReason(r.key)}
                    />
                    {r.label}
                  </label>
                ))}
              </fieldset>
              <label className="field">
                补充说明（选填）
                <textarea rows={3} maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)} />
              </label>
              {error && (
                <p className="err" role="alert">
                  {error.message}
                </p>
              )}
              <div className={styles.row}>
                <button type="submit" className="btn btn-primary" disabled={pending || !reason}>
                  {pending ? "提交中…" : "提交举报"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={close}>
                  取消
                </button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
