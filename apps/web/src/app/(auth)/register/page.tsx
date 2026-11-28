import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/RegisterForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "注册 · 言出法随" };

export default function RegisterPage() {
  return (
    <>
      <header>
        <h1 className={styles.title}>注册</h1>
        <p className={styles.lead}>注册后可以发布技能和人设、评论、收藏。</p>
      </header>
      <RegisterForm />
      <p className={styles.alt}>
        已经有账号了？<Link href="/login">登录</Link>
      </p>
    </>
  );
}
