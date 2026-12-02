import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthSwitchPage } from "@/components/auth/AuthSwitchPage";

export const metadata: Metadata = { title: "找回密码 · 言出法随" };

/** 直接打开或刷新 /reset-password 时的完整页面（登录卡片翻到背面的找回密码）；站内点「登录」弹出的是同一张卡片（AuthDialogHost） */
export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="vh">找回密码</h1>
      {/* 卡片读地址里的参数（登录后去哪），要包在 Suspense 里，页面其余部分才能静态生成 */}
      <Suspense>
        <AuthSwitchPage initial="reset" />
      </Suspense>
    </>
  );
}
