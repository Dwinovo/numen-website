import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "登录 · 言出法随" };

export default function LoginPage() {
  return (
    <>
      <header>
        <h1 className={styles.title}>登录</h1>
        <p className={styles.lead}>浏览和下载不用登录；发布、评论、收藏需要账号。</p>
      </header>
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className={styles.alt}>
        还没有账号？<Link href="/register">注册</Link>
      </p>
    </>
  );
}
