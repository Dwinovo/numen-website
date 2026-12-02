import { AppError } from "@numen/kernel";
import { normalizePhone } from "./phone";

/** 账号绑定的联系方式：能收验证码、能用来找到账号的渠道 */
export type ContactChannel = "phone" | "email";

export const CONTACT_CHANNELS = ["phone", "email"] as const satisfies readonly ContactChannel[];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 邮箱统一成小写（Better Auth 存的就是小写），格式不对就报错 */
export function normalizeEmail(input: string): string {
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) {
    throw new AppError("invalid", "identity.email_invalid", "邮箱格式不正确");
  }
  return email;
}

/** 每种联系方式怎么规范化（手机号成 E.164，邮箱成小写）：存储、比较、发送都用规范化后的值 */
export const normalizeContact: Record<ContactChannel, (input: string) => string> = {
  phone: normalizePhone,
  email: normalizeEmail,
};
