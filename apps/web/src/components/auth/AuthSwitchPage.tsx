"use client";
import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { AuthSwitch } from "./AuthSwitch";
import type { AuthTab } from "./auth-dialog";

/** 每一面的独立地址 */
const PATH: Record<AuthTab, string> = { login: "/login", register: "/register", reset: "/reset-password" };

/**
 * 独立的 /login、/register、/reset-password 页面：同一张卡片，切换时只把地址换成对应的那个
 * （不重新加载页面，面板才能滑过去、卡片才能翻过去）。用原生 history.replaceState，Next.js 会同步它的路由状态；
 * 地址里的参数（登录后去哪的 next）保留。
 */
export function AuthSwitchPage({ initial }: { initial: AuthTab }) {
  const [tab, setTab] = useState(initial);
  return (
    <div className={styles.switchFrame}>
      <AuthSwitch
        tab={tab}
        onSwitch={(next) => {
          setTab(next);
          window.history.replaceState(null, "", PATH[next] + window.location.search);
        }}
      />
    </div>
  );
}
