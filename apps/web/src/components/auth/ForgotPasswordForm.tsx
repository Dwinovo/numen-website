"use client";
import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { postJson } from "@/lib/api";
import { useSubmit } from "./useSubmit";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { pending, error, submit } = useSubmit(
    () => postJson("/api/auth/request-password-reset", { email: email.trim() }),
    () => setSent(true),
  );

  // 不管邮箱有没有注册都显示同样的提示，免得被用来探测哪些邮箱注册过
  if (sent) {
    return (
      <p className={styles.notice} role="status">
        如果 {email.trim()} 注册过账号，你会收到一封重设密码的邮件，链接 30 分钟内有效。没收到的话看看垃圾邮件。
      </p>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="field">
        注册时用的邮箱
        <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {error && (
        <p className={styles.formError} role="alert">
          {error.message}
        </p>
      )}
      <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending || !email.trim()}>
        {pending ? "发送中…" : "发送重设链接"}
      </button>
    </form>
  );
}
