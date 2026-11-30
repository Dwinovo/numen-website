"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { type ApiError, postJson } from "@/lib/api";
import { notifyAuthChanged } from "@/lib/auth-events";
import { postWithHumanCheck } from "@/lib/human-check";
import { useSubmit } from "./useSubmit";

type Field = "username" | "email" | "password" | "phone" | "code";

/** 服务端错误码落到哪个输入框下面显示。 */
const FIELD_OF: Record<string, Field> = {
  "identity.username_invalid": "username",
  "identity.username_reserved": "username",
  "identity.username_taken": "username",
  "identity.email_taken": "email",
  "identity.password_invalid": "password",
  "identity.phone_invalid": "phone",
  "identity.phone_taken": "phone",
  "identity.code_mismatch": "code",
  "identity.code_expired": "code",
  "identity.code_too_many_attempts": "code",
};

const fieldOf = (error: ApiError | null) => (error ? FIELD_OF[error.code] : undefined);

export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", email: "", password: "", phone: "", code: "" });
  const [agreed, setAgreed] = useState(false);
  const set = (key: Field) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  // 获取验证码
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [codeError, setCodeError] = useState<ApiError | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendCode() {
    setSending(true);
    setCodeError(null);
    // 服务端要求人机验证时会先弹出验证，做完自动重发
    const result = await postWithHumanCheck<{ resendAfterSeconds: number }>("/api/identity/phone-code", {
      phone: form.phone.trim(),
      purpose: "register",
    });
    setSending(false);
    if (result.ok) {
      setCodeSent(true);
      setCooldown(result.data.resendAfterSeconds);
    } else {
      setCodeError(result.error);
      if (result.error.retryAfterSeconds) setCooldown(result.error.retryAfterSeconds);
    }
  }

  const { pending, error, submit } = useSubmit(
    () =>
      postJson<{ username: string }>("/api/identity/register", {
        ...form,
        email: form.email.trim(),
        username: form.username.trim(),
        phone: form.phone.trim(),
        code: form.code.trim(),
      }),
    (data) => {
      notifyAuthChanged();
      router.replace(`/u/${data.username}`);
      router.refresh();
    },
  );

  const errorFor = (field: Field) => {
    if (field === "phone" && codeError && fieldOf(codeError) !== "code") return codeError.message;
    return fieldOf(error) === field ? error?.message : undefined;
  };
  const generalError = error && !fieldOf(error) ? error.message : undefined;
  const ready = agreed && Object.values(form).every((v) => v.trim() !== "");

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="field">
        用户名
        <input
          autoComplete="username"
          maxLength={20}
          required
          value={form.username}
          onChange={set("username")}
          aria-invalid={!!errorFor("username")}
        />
        {errorFor("username") ? (
          <span className="err">{errorFor("username")}</span>
        ) : (
          <span className="hint">3–20 位小写字母、数字、- 或 _，会出现在你的主页和技能地址里，注册后不能改</span>
        )}
      </label>

      <label className="field">
        邮箱
        <input
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={set("email")}
          aria-invalid={!!errorFor("email")}
        />
        {errorFor("email") ? (
          <span className="err">{errorFor("email")}</span>
        ) : (
          <span className="hint">用来登录和找回密码</span>
        )}
      </label>

      <label className="field">
        密码
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          value={form.password}
          onChange={set("password")}
          aria-invalid={!!errorFor("password")}
        />
        {errorFor("password") ? (
          <span className="err">{errorFor("password")}</span>
        ) : (
          <span className="hint">至少 8 位</span>
        )}
      </label>

      <div className="field">
        <label htmlFor="phone">手机号</label>
        <div className={styles.row}>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={11}
            required
            value={form.phone}
            onChange={set("phone")}
            aria-invalid={!!errorFor("phone")}
          />
          <button
            className="btn"
            type="button"
            onClick={sendCode}
            disabled={sending || cooldown > 0 || form.phone.trim().length < 11}
          >
            {cooldown > 0 ? `${cooldown} 秒后重发` : codeSent ? "重新获取" : "获取验证码"}
          </button>
        </div>
        {errorFor("phone") ? (
          <span className="err">{errorFor("phone")}</span>
        ) : (
          <span className="hint">
            {codeSent ? "验证码已发送，5 分钟内有效" : "根据《网络安全法》，发布内容需要验证手机号。号码不会公开"}
          </span>
        )}
      </div>

      <label className="field">
        验证码
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={form.code}
          onChange={set("code")}
          aria-invalid={!!errorFor("code")}
        />
        {errorFor("code") && <span className="err">{errorFor("code")}</span>}
      </label>

      <label className={styles.check}>
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          我已阅读并同意<Link href="/terms">用户协议</Link>、<Link href="/privacy">隐私政策</Link>和
          <Link href="/guidelines">社区规范</Link>
        </span>
      </label>

      {generalError && (
        <p className={styles.formError} role="alert">
          {generalError}
        </p>
      )}
      <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending || !ready}>
        {pending ? "注册中…" : "注册"}
      </button>
    </form>
  );
}
