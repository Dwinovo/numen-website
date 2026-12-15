"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Card, FieldRow } from "@/components/account/ui";
import { NEW_PASSWORD_INPUT, newPasswordReady } from "@/components/auth/NewPasswordField";
import { RevealButton, usePasswordReveal } from "@/components/auth/PasswordReveal";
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

function ErrorLine({ message }: { message: string | undefined }) {
  return message ? (
    <p className={styles.error} role="alert">
      {message}
    </p>
  ) : null;
}

/** 个人资料：显示名、简介可改，用户名只读。一张卡片，底下一条保存栏 */
export function ProfileForm(props: {
  username: string;
  displayName: string;
  bio: string;
  limits: { displayName: number; bio: number };
}) {
  const router = useRouter();
  const id = useId();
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
    <form onSubmit={submit} noValidate>
      <Card
        foot={
          <>
            <ErrorLine message={error?.message} />
            {saved && (
              <p className={styles.saved} role="status">
                已保存
              </p>
            )}
            <button
              className="btn btn-primary btn-sm"
              type="submit"
              disabled={pending || !changed || !form.displayName.trim()}
            >
              {pending ? "保存中…" : "保存"}
            </button>
          </>
        }
      >
        <FieldRow label="显示名" htmlFor={`${id}-name`}>
          <input
            id={`${id}-name`}
            maxLength={props.limits.displayName}
            required
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
          />
        </FieldRow>
        <FieldRow label="用户名" hint="注册后不能修改" htmlFor={`${id}-username`}>
          <input id={`${id}-username`} value={`@${props.username}`} disabled />
        </FieldRow>
        <FieldRow label="简介" hint={`${form.bio.length} / ${props.limits.bio}`} htmlFor={`${id}-bio`}>
          <textarea
            id={`${id}-bio`}
            rows={3}
            maxLength={props.limits.bio}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </FieldRow>
      </Card>
    </form>
  );
}

/** 改密码（账号安全里展开的那一行）。成功后调 onDone 收起 */
export function PasswordForm({ onDone }: { onDone: (notice: string) => void }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "" });
  const reveal = usePasswordReveal();
  const id = useId();
  const { pending, error, submit } = useSubmit(
    () =>
      postJson("/api/identity/me/password", { currentPassword: form.currentPassword, newPassword: form.newPassword }),
    () => onDone("密码已修改"),
  );
  const ready = form.currentPassword !== "" && newPasswordReady(form.newPassword);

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
      <div className="field">
        <label htmlFor={`${id}-new`}>新密码</label>
        <div className={`input-box ${styles.secret}`}>
          <input
            id={`${id}-new`}
            {...NEW_PASSWORD_INPUT}
            type={reveal.type}
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          />
          <RevealButton shown={reveal.shown} onToggle={reveal.toggle} className={styles.reveal} />
        </div>
        <span className="hint">至少 8 位，改完后其他设备上的登录会退出</span>
      </div>
      <div className={styles.actions}>
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending || !ready}>
          {pending ? "修改中…" : "修改密码"}
        </button>
        <ErrorLine message={error?.message} />
      </div>
    </form>
  );
}

/** 换绑手机号（账号安全里展开的那一行）：新号码收验证码，再输一次密码确认是本人 */
export function PhoneForm({ onDone }: { onDone: (notice: string) => void }) {
  const router = useRouter();
  const id = useId();
  const [form, setForm] = useState({ phone: "", code: "", password: "" });
  const phoneCode = useVerificationCode("phone", "change_phone", form.phone);
  const { pending, error, submit } = useSubmit(
    () => postJson("/api/identity/me/phone", form),
    () => {
      onDone("手机号已更换");
      router.refresh();
    },
  );
  const ready = form.phone.trim().length >= 11 && /^\d{6}$/.test(form.code.trim()) && form.password;

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <div className="field human-check-anchor">
        <label htmlFor={`${id}-phone`}>新手机号</label>
        <div className={styles.row}>
          <input
            id={`${id}-phone`}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={11}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            aria-invalid={!!phoneCode.error}
          />
          <button className="btn" type="button" onClick={() => void phoneCode.send()} disabled={!phoneCode.canSend}>
            {phoneCode.label}
          </button>
        </div>
        {phoneCode.error ? (
          <span className="err">{phoneCode.error.message}</span>
        ) : (
          phoneCode.sent && <span className="hint">验证码已发送，5 分钟内有效</span>
        )}
        {phoneCode.humanCheck}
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
      </label>
      <div className={styles.actions}>
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending || !ready}>
          {pending ? "换绑中…" : "换绑"}
        </button>
        <ErrorLine message={error?.message} />
      </div>
    </form>
  );
}
