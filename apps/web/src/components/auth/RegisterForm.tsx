"use client";
import { AtSign, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DocLink } from "@/components/legal/DocLink";
import { GUIDELINES, PRIVACY, TERMS } from "@/components/legal/docs";
import { profileHref } from "@/components/site/links";
import { type ApiError, postJson } from "@/lib/api";
import { notifyViewerChanged } from "@/lib/viewer-events";
import { AuthField } from "./AuthField";
import styles from "./auth.module.css";
import { CodeFields, isCodeError } from "./CodeFields";
import { NewPasswordField, newPasswordReady } from "./NewPasswordField";
import { useSubmit } from "./useSubmit";

type Field = "username" | "email" | "password" | "phone" | "code";

/** 服务端错误码落到哪个输入框下面显示。 */
const FIELD_OF: Record<string, Field> = {
  "identity.username_invalid": "username",
  "identity.username_reserved": "username",
  "identity.username_taken": "username",
  "identity.email_taken": "email",
  "identity.email_invalid": "email",
  "identity.password_invalid": "password",
};

const fieldOf = (error: ApiError | null) => (error ? FIELD_OF[error.code] : undefined);

/** 独立注册成功后去个人主页，其他场景由调用方决定后续动作 */
export function RegisterForm({ onDone }: { onDone?: (username: string) => void }) {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", email: "", password: "", phone: "", code: "" });
  const [agreed, setAgreed] = useState(false);
  const set = (key: Field) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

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
      notifyViewerChanged();
      if (onDone) onDone(data.username);
      else router.replace(profileHref(data.username));
      router.refresh();
    },
  );

  const errorFor = (field: Field) => (fieldOf(error) === field ? error?.message : undefined);
  // 手机号和验证码的错误由 CodeFields 显示在对应的框下面
  const generalError = error && !fieldOf(error) && !isCodeError("phone", error) ? error.message : undefined;
  const ready = agreed && Object.values(form).every((v) => v.trim() !== "") && newPasswordReady(form.password);

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <AuthField
        icon={AtSign}
        label="用户名"
        autoComplete="username"
        maxLength={20}
        required
        value={form.username}
        onChange={set("username")}
        error={errorFor("username")}
      />
      <AuthField
        icon={Mail}
        label="邮箱"
        type="email"
        autoComplete="email"
        required
        value={form.email}
        onChange={set("email")}
        error={errorFor("email")}
      />
      <NewPasswordField
        label="密码（至少 8 位）"
        value={form.password}
        onChange={set("password")}
        error={errorFor("password")}
      />
      <CodeFields
        channel="phone"
        purpose="register"
        target={form.phone}
        onTarget={(phone) => setForm({ ...form, phone })}
        code={form.code}
        onCode={(code) => setForm({ ...form, code })}
        error={error}
      />

      <label className={styles.check}>
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          我已阅读并同意
          <DocLink doc={TERMS} newTab />、<DocLink doc={PRIVACY} newTab />和<DocLink doc={GUIDELINES} newTab />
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
