"use client";
import type { ComponentProps } from "react";
import { PasswordField } from "./AuthField";

/**
 * 设新密码的输入框属性，注册、找回密码、设置里改密码共用。只输一遍：框右边的眼睛可以看明文，
 * 设错了也能用验证码再改，不用「再输一次」。new-password 让密码管理器能生成并保存强密码。
 */
export const NEW_PASSWORD_INPUT = {
  autoComplete: "new-password",
  minLength: 8,
  maxLength: 72,
  required: true,
} as const;

/** 新密码能不能提交：长度在范围内（服务端同样会检查） */
export const newPasswordReady = (password: string) =>
  password.length >= NEW_PASSWORD_INPUT.minLength && password.length <= NEW_PASSWORD_INPUT.maxLength;

/** 登录卡片样式的新密码框（注册、找回密码） */
export function NewPasswordField(props: Omit<ComponentProps<typeof PasswordField>, keyof typeof NEW_PASSWORD_INPUT>) {
  return <PasswordField {...props} {...NEW_PASSWORD_INPUT} />;
}
