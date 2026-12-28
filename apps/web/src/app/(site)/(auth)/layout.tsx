import type { Metadata } from "next";
import type { ReactNode } from "react";
import styles from "@/components/auth/auth.module.css";

export const metadata: Metadata = { robots: { index: false } };

/** 登录、注册、找回/重设密码的独立页面：内容居中 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <main className={styles.shell}>{children}</main>;
}
