"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSubmit } from "@/components/auth/useSubmit";
import { useVerificationCode } from "@/components/auth/useVerificationCode";
import { postJson } from "@/lib/api";
import { notifyViewerChanged } from "@/lib/viewer-events";
import styles from "./settings.module.css";

/** 保存成功后在按钮旁边短暂显示「已保存」 */
function useSaved() {
  const [saved, setSaved] = useState(false);
  return {
    saved,
    flash() {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  };
}

function Feedback({ error, saved, savedText }: { error: string | undefined; saved: boolean; savedText: string }) {
  if (error) {
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );
  }
  return saved ? (
    <p className={styles.saved} role="status">
      {savedText}
    </p>
  ) : null;
}

export function ProfileForm(props: { displayName: string; bio: string; limits: { displayName: number; bio: number } }) {
  const router = useRouter();
  const [form, setForm] = useState({ displayName: props.displayName, bio: props.bio });
  const { saved, flash } = useSaved();
  const { pending, error, submit } = useSubmit(
    () => postJson("/api/identity/me/profile", form),
    () => {
      flash();
      notifyViewerChanged(); // 页头的显示名跟着变
      router.refresh();
    },
  );
  const changed = form.displayName !== props.displayName || form.bio !== props.bio;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="field">
        显示名
        <input
          maxLength={props.limits.displayName}
          required
          value={form.displayName}
          onChange={(e) => setForm({ ...form, displayName: e.target.value })}
        />
        <span className="hint">显示在你的主页和发布的资源旁边，可以用中文</span>
      </label>
      <label className="field">
        简介
        <textarea
          rows={3}
          maxLength={props.limits.bio}
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
        />
        <span className="hint">
          {form.bio.length}/{props.limits.bio}
        </span>
      </label>
      <div className={styles.actions}>
        <button
          className="btn btn-primary btn-sm"
          type="submit"
          disabled={pending || !changed || !form.displayName.trim()}
        >
          {pending ? "保存中…" : "保存"}
        </button>
        <Feedback error={error?.message} saved={saved} savedText="已保存" />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const { saved, flash } = useSaved();
  const mismatch = form.confirm !== "" && form.confirm !== form.newPassword;
  const { pending, error, submit } = useSubmit(
    () =>
      postJson("/api/identity/me/password", { currentPassword: form.currentPassword, newPassword: form.newPassword }),
    () => {
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      flash();
    },
  );
  const ready = form.currentPassword && form.newPassword.length >= 8 && form.confirm === form.newPassword;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label className="field">
        当前密码
        <input
          type="password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        />
      </label>
      <label className="field">
        新密码
        <input
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
        />
        <span className="hint">至少 8 位。改完后其他设备上的登录会退出</span>
      </label>
      <label className="field">
        再输一次新密码
        <input
          type="password"
          autoComplete="new-password"
          maxLength={72}
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          aria-invalid={mismatch}
        />
        {mismatch && <span className="err">两次输入的新密码不一样</span>}
      </label>
      <div className={styles.actions}>
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending || !ready}>
          {pending ? "修改中…" : "修改密码"}
        </button>
        <Feedback error={error?.message} saved={saved} savedText="密码已修改" />
      </div>
    </form>
  );
}

export function PhoneForm({ current }: { current: string | null }) {
  const router = useRouter();
  const [form, setForm] = useState({ phone: "", code: "", password: "" });
  const phoneCode = useVerificationCode("phone", "change_phone");
  const { saved, flash } = useSaved();
  const { pending, error, submit } = useSubmit(
    () => postJson("/api/identity/me/phone", form),
    () => {
      setForm({ phone: "", code: "", password: "" });
      flash();
      router.refresh();
    },
  );
  const ready = form.phone.trim().length >= 11 && /^\d{6}$/.test(form.code.trim()) && form.password;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p className={styles.current}>当前绑定：{current ?? "未绑定"}</p>
      <div className="field">
        <label htmlFor="new-phone">新手机号</label>
        <div className={styles.row}>
          <input
            id="new-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={11}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            aria-invalid={!!phoneCode.error}
          />
          <button
            className="btn"
            type="button"
            onClick={() => void phoneCode.send(form.phone)}
            disabled={!phoneCode.canSend(form.phone)}
          >
            {phoneCode.label}
          </button>
        </div>
        {phoneCode.error ? (
          <span className="err">{phoneCode.error.message}</span>
        ) : (
          phoneCode.sent && <span className="hint">验证码已发送，5 分钟内有效</span>
        )}
      </div>
      <label className="field">
        验证码
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value })}
        />
      </label>
      <label className="field">
        当前密码
        <input
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <span className="hint">换绑手机号要确认是你本人</span>
      </label>
      <div className={styles.actions}>
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending || !ready}>
          {pending ? "换绑中…" : "换绑"}
        </button>
        <Feedback error={error?.message} saved={saved} savedText="手机号已更换" />
      </div>
    </form>
  );
}
