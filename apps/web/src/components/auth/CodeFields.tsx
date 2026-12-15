"use client";
import type { ContactChannel, VerificationPurpose } from "@numen/identity";
import { ShieldCheck } from "lucide-react";
import styles from "@/app/(auth)/auth.module.css";
import type { ApiError } from "@/lib/api";
import { AuthField } from "./AuthField";
import { CONTACT_FIELDS } from "./contacts";
import { useVerificationCode } from "./useVerificationCode";

/**
 * 服务端错误码落到哪个框下面：每种联系方式只认自己的（注册表单里另有邮箱框，邮箱格式不对要显示在那里，
 * 不能被手机号的验证码框抢走），验证码的错误各种联系方式一样。
 */
const TARGET_ERRORS: Record<ContactChannel, readonly string[]> = {
  phone: ["identity.phone_invalid", "identity.phone_taken", "identity.phone_not_registered"],
  email: ["identity.email_invalid", "identity.email_not_registered"],
};
const CODE_ERRORS: readonly string[] = [
  "identity.code_mismatch",
  "identity.code_expired",
  "identity.code_too_many_attempts",
];

export function codeFieldOf(channel: ContactChannel, error: ApiError | null): "target" | "code" | undefined {
  if (!error) return undefined;
  if (TARGET_ERRORS[channel].includes(error.code)) return "target";
  if (CODE_ERRORS.includes(error.code)) return "code";
  return undefined;
}

/** 这个错误会显示在联系方式或验证码框下面（表单就不必再在按钮上方显示一遍） */
export const isCodeError = (channel: ContactChannel, error: ApiError | null) => !!codeFieldOf(channel, error);

interface Props {
  channel: ContactChannel;
  purpose: VerificationPurpose;
  target: string;
  onTarget: (value: string) => void;
  code: string;
  onCode: (value: string) => void;
  /** 表单提交返回的错误：联系方式、验证码相关的显示在对应的框下面 */
  error: ApiError | null;
}

/**
 * 联系方式（手机号或邮箱，框里右侧是「获取验证码」）+ 验证码。注册、验证码登录、找回密码共用；
 * 每种联系方式的图标、占位文字、输入框属性取自 CONTACT_FIELDS。
 * 发送验证码失败的错误显示在联系方式下面；提交时的错误按错误码落到对应的框。
 */
export function CodeFields({ channel, purpose, target, onTarget, code, onCode, error }: Props) {
  const field = CONTACT_FIELDS[channel];
  const sender = useVerificationCode(channel, purpose, target);
  const submitField = codeFieldOf(channel, error);
  // 发送验证码时的错误（号码不对、太频繁、人机验证……）都显示在联系方式下面
  const sendError = sender.error;

  return (
    <>
      <div className="human-check-anchor">
        <AuthField
          icon={field.icon}
          label={field.label}
          {...field.input}
          required
          value={target}
          onChange={(e) => onTarget(e.target.value)}
          error={sendError?.message ?? (submitField === "target" ? error?.message : undefined)}
          trailing={
            <button
              className={styles.inlineButton}
              type="button"
              onClick={() => void sender.send()}
              disabled={!sender.canSend}
            >
              {sender.label}
            </button>
          }
        />
        {sender.humanCheck}
      </div>
      <AuthField
        icon={ShieldCheck}
        label="验证码"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        required
        value={code}
        onChange={(e) => onCode(e.target.value)}
        error={submitField === "code" ? error?.message : undefined}
      />
    </>
  );
}
