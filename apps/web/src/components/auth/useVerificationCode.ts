"use client";
import type { ContactChannel, VerificationPurpose } from "@numen/identity";
import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/api";
import { HUMAN_CHECK_CANCELLED, postWithHumanCheck } from "@/lib/human-check";
import { useHumanCheckSlot } from "@/lib/human-check/useHumanCheckSlot";
import { CONTACT_FIELDS } from "./contacts";

/**
 * 「获取验证码」按钮的状态：发送、倒计时、已发送、发送失败的错误。
 * 服务端要求人机验证时，验证组件显示在 humanCheck 里（表单把它放在联系方式的框下面）；验证没做完就改了地址，验证收起、不发送。
 * 发到哪种联系方式（手机号、邮箱）、做什么用（注册、登录、换绑、找回密码）、发到哪个地址都是参数。
 */
export function useVerificationCode(channel: ContactChannel, purpose: VerificationPurpose, target: string) {
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const human = useHumanCheckSlot();
  const { cancel } = human;

  // 地址变了，正在做的验证是给旧地址的，收起
  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在地址变化时触发
  useEffect(() => cancel(), [target, cancel]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send() {
    setSending(true);
    setError(null);
    const result = await postWithHumanCheck<{ resendAfterSeconds: number }>(
      "/api/identity/codes",
      {
        channel,
        target: target.trim(),
        purpose,
      },
      human.present,
    );
    setSending(false);
    if (result.ok) {
      setSent(true);
      setCooldown(result.data.resendAfterSeconds);
    } else if (result.error.code !== HUMAN_CHECK_CANCELLED) {
      setError(result.error);
      if (result.error.retryAfterSeconds) setCooldown(result.error.retryAfterSeconds);
    }
  }

  const label = human.active ? "请完成验证" : cooldown > 0 ? `${cooldown} 秒后重发` : sent ? "重新获取" : "获取验证码";
  return {
    send,
    sending,
    sent,
    cooldown,
    error,
    label,
    humanCheck: human.slot,
    canSend: !sending && cooldown <= 0 && CONTACT_FIELDS[channel].complete(target),
  };
}
