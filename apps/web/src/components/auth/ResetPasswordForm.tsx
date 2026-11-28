"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { postJson } from "@/lib/api";
import { useSubmit } from "./useSubmit";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const mismatch = confirm !== "" && confirm !== password;
  const { pending, error, submit } = useSubmit(
    () => postJson("/api/auth/reset-password", { newPassword: password, token }),
    () => setDone(true),
  );

  if (!token) {
    return (
      <p className={styles.notice}>
        链接不完整。请从邮件里的链接打开，或<Link href="/forgot-password">重新申请</Link>。
      </p>
    );
  }

  if (done) {
    return (
      <p className={styles.notice} role="status">
        密码已重设，所有设备上的登录都已退出。<Link href="/login">用新密码登录</Link>
      </p>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="field">
        新密码
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <span className="hint">至少 8 位</span>
      </label>
      <label className="field">
        再输一次
        <input
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={mismatch}
        />
        {mismatch && <span className="err">两次输入的密码不一样</span>}
      </label>
      {error && (
        <p className={styles.formError} role="alert">
          {error.message}
          {error.code === "INVALID_TOKEN" && (
            <>
              {" "}
              <Link href="/forgot-password">重新申请</Link>
            </>
          )}
        </p>
      )}
      <button
        className={`btn btn-primary ${styles.submit}`}
        type="submit"
        disabled={pending || password.length < 8 || password !== confirm}
      >
        {pending ? "提交中…" : "设置新密码"}
      </button>
    </form>
  );
}
