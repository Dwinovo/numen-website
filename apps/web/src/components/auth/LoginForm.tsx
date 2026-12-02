"use client";
import { UserRound } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { postJson } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { AuthField, PasswordField } from "./AuthField";
import { CodeFields, isCodeError } from "./CodeFields";
import { useSubmit } from "./useSubmit";

type Mode = "password" | "code";

const MODES: readonly { key: Mode; label: string }[] = [
  { key: "password", label: "密码登录" },
  { key: "code", label: "验证码登录" },
];

/**
 * 登录表单，两种方式：账号（邮箱或手机号）+ 密码；手机号 + 短信验证码。
 * onDone 给了（弹窗里）就留在原页面，否则（独立页面）跳到地址里的 next。onForgot：点「忘记密码？」（卡片翻到找回密码那面）。
 */
export function LoginForm({ onDone, onForgot }: { onDone?: () => void; onForgot: () => void }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [mode, setMode] = useState<Mode>("password");
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");

  const { pending, error, submit } = useSubmit(
    () =>
      mode === "password"
        ? postJson("/api/identity/sign-in", { account: account.trim(), password })
        : postJson("/api/identity/sign-in/code", { channel: "phone", target: phone.trim(), code: code.trim() }),
    () => {
      notifyViewerChanged();
      if (onDone) onDone();
      else router.replace(next);
      router.refresh();
    },
  );

  // 验证码登录时，手机号和验证码的错误显示在对应的框下面
  const generalError = error && !(mode === "code" && isCodeError("phone", error)) ? error.message : undefined;
  const ready =
    mode === "password" ? account.trim() !== "" && password !== "" : phone.trim() !== "" && code.trim() !== "";

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <fieldset className={styles.modes}>
        <legend className="vh">登录方式</legend>
        {MODES.map((m) => (
          <button key={m.key} type="button" aria-pressed={mode === m.key} onClick={() => setMode(m.key)}>
            {m.label}
          </button>
        ))}
      </fieldset>

      {mode === "password" ? (
        <>
          <AuthField
            icon={UserRound}
            label="邮箱或手机号"
            autoComplete="username"
            required
            value={account}
            onChange={(e) => setAccount(e.target.value)}
          />
          <PasswordField
            label="密码"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" className={styles.forgot} onClick={onForgot}>
            忘记密码？
          </button>
        </>
      ) : (
        <CodeFields
          channel="phone"
          purpose="login"
          target={phone}
          onTarget={setPhone}
          code={code}
          onCode={setCode}
          error={error}
        />
      )}

      {generalError && (
        <p className={styles.formError} role="alert">
          {generalError}
        </p>
      )}
      <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending || !ready}>
        {pending ? "登录中…" : "登录"}
      </button>
    </form>
  );
}
