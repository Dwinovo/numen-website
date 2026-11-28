import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "重设密码 · 言出法随" };

export default function ResetPasswordPage() {
  return (
    <>
      <header>
        <h1 className={styles.title}>重设密码</h1>
      </header>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
