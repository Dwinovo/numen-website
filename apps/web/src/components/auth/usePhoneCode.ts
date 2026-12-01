"use client";
import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/api";
import { postWithHumanCheck } from "@/lib/human-check";

/**
 * 「获取验证码」按钮的状态：发送（服务端要求时先弹人机验证）、倒计时、已发送、发送失败的错误。
 * 注册和换绑手机号共用，只有用途不同。
 */
export function usePhoneCode(purpose: "register" | "change_phone") {
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(phone: string) {
    setSending(true);
    setError(null);
    const result = await postWithHumanCheck<{ resendAfterSeconds: number }>("/api/identity/phone-code", {
      phone: phone.trim(),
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
    canSend: (phone: string) => !sending && cooldown <= 0 && phone.trim().length >= 11,
  };
}
