import { AppError } from "@numen/kernel";

const MAINLAND_MOBILE = /^1[3-9]\d{9}$/;

/**
 * 把用户输入的手机号规范成 E.164（+86 开头）。
 * 第一版只收中国大陆手机号；以后开放海外号码时只改这里和短信适配器。
 */
export function normalizePhone(input: string): string {
  const digits = input.replace(/[\s-]/g, "").replace(/^\+?86/, "");
  if (!MAINLAND_MOBILE.test(digits)) {
    throw new AppError("invalid", "identity.phone_invalid", "手机号格式不正确");
  }
  return `+86${digits}`;
}

/** 日志和后台里显示用：+86 138****8000 */
export const maskPhone = (e164: string): string => e164.replace(/^(\+86)(\d{3})\d{4}(\d{4})$/, "$1 $2****$3");
