import type { ContactChannel } from "@numen/identity";
import { type LucideIcon, Mail, Phone } from "lucide-react";
import type { InputHTMLAttributes } from "react";

/** 每种联系方式在表单上的样子：图标、占位文字、输入框属性，以及填到什么程度才能点「获取验证码」 */
export interface ContactField {
  icon: LucideIcon;
  label: string;
  input: Pick<InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode" | "autoComplete" | "maxLength">;
  /** 看起来填完整了（只是前端的粗判断，格式由服务端检查） */
  complete: (value: string) => boolean;
}

/** 表单里和联系方式有关的部分（验证码输入框、找回密码的方式）都从这里取，加一种联系方式只加一行 */
export const CONTACT_FIELDS: Record<ContactChannel, ContactField> = {
  phone: {
    icon: Phone,
    label: "手机号",
    input: { type: "tel", inputMode: "numeric", autoComplete: "tel-national", maxLength: 11 },
    complete: (v) => v.replace(/\D/g, "").length >= 11,
  },
  email: {
    icon: Mail,
    label: "邮箱",
    input: { type: "email", autoComplete: "email", maxLength: 254 },
    complete: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  },
};
