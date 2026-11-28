import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "找回密码 · 言出法随" };

export default function ForgotPasswordPage() {
  return (
    <>
      <header>
        <h1 className={styles.title}>找回密码</h1>
        <p className={styles.lead}>我们会给你的邮箱发一个重设密码的链接。</p>
      </header>
      <ForgotPasswordForm />
      <p className={styles.alt}>
        想起来了？<Link href="/login">登录</Link>
      </p>
    </>
  );
}
