"use client";
import { PasswordField } from "./AuthField";

/** 新密码能不能提交：长度够、两次一样 */
export const newPasswordReady = (password: string, confirm: string) =>
  password.length >= 8 && password.length <= 72 && password === confirm;

interface Props {
  password: string;
  onPassword: (value: string) => void;
  confirm: string;
  onConfirm: (value: string) => void;
}

/** 新密码 + 再输一次，两种找回密码方式共用 */
export function NewPasswordFields({ password, onPassword, confirm, onConfirm }: Props) {
  const mismatch = confirm !== "" && confirm !== password;
  return (
    <>
      <PasswordField
        label="新密码（至少 8 位）"
        autoComplete="new-password"
        minLength={8}
        maxLength={72}
        required
        value={password}
        onChange={(e) => onPassword(e.target.value)}
      />
      <PasswordField
        label="再输一次新密码"
        autoComplete="new-password"
        required
        value={confirm}
        onChange={(e) => onConfirm(e.target.value)}
        error={mismatch ? "两次输入的密码不一样" : undefined}
      />
    </>
  );
}
