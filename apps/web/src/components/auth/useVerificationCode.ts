"use client";
import type { ContactChannel, VerificationPurpose } from "@numen/identity";
import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/api";
import { postWithHumanCheck } from "@/lib/human-check";
import { CONTACT_FIELDS } from "./contacts";

/**
 * 「获取验证码」按钮的状态：发送（服务端要求时先弹人机验证）、倒计时、已发送、发送失败的错误。
 * 发到哪种联系方式（手机号、邮箱）、做什么用（注册、登录、换绑、找回密码）都是参数。
 */
export function useVerificationCode(channel: ContactChannel, purpose: VerificationPurpose) {
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(target: string) {
    setSending(true);
    setError(null);
    const result = await postWithHumanCheck<{ resendAfterSeconds: number }>("/api/identity/codes", {
      channel,
      target: target.trim(),
      purpose,
    });
    setSending(false);
    if (result.ok) {
      setSent(true);
      setCooldown(result.data.resendAfterSeconds);
    } else {
      setError(result.error);
      if (result.error.retryAfterSeconds) setCooldown(result.error.retryAfterSeconds);
    }
  }

  const label = cooldown > 0 ? `${cooldown} 秒后重发` : sent ? "重新获取" : "获取验证码";
  return {
    send,
    sending,
    sent,
    cooldown,
    error,
    label,
    canSend: (target: string) => !sending && cooldown <= 0 && CONTACT_FIELDS[channel].complete(target),
  };
}
