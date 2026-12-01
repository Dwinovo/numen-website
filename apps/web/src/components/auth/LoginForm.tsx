"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { postJson } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { useSubmit } from "./useSubmit";

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { pending, error, submit } = useSubmit(
    () => postJson("/api/auth/sign-in/email", { email: email.trim(), password }),
    () => {
      notifyViewerChanged();
      router.replace(next);
      router.refresh();
    },
  );

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="field">
        邮箱
        <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>
          密码
          <Link href="/forgot-password" className="hint" style={{ float: "right" }}>
            忘记密码？
          </Link>
        </span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p className={styles.formError} role="alert">
          {error.message}
        </p>
      )}
      <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending || !email || !password}>
        {pending ? "登录中…" : "登录"}
      </button>
    </form>
  );
}
