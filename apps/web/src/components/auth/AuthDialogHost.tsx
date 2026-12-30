"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Dialog } from "@/components/site/Dialog";
import { profileHref } from "@/components/site/links";
import { useViewer } from "@/lib/viewer";
import { AuthSwitch } from "./AuthSwitch";
import styles from "./auth.module.css";
import { type AuthTab, closeAuth, openAuth, useAuthDialog } from "./auth-dialog";

const TITLES: Record<AuthTab, string> = { login: "登录", register: "注册", reset: "找回密码" };

/**
 * 全站唯一的登录/注册/找回密码弹窗，挂在根布局里，openAuth() 打开。和独立页面同一张卡片（AuthSwitch）。
 * 换了页面或已经登录了，就自己关掉。
 */
export function AuthDialogHost() {
  const tab = useAuthDialog();
  const router = useRouter();
  const pathname = usePathname();
  const viewer = useViewer();

  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在换页面时关，pathname 是触发条件
  useEffect(() => closeAuth(), [pathname]);
  useEffect(() => {
    if (viewer) closeAuth();
  }, [viewer]);

  if (!tab) return null;
  return (
    <Dialog
      title={TITLES[tab]}
      titleHidden
      className={styles.switchDialog}
      bodyClassName={styles.switchDialogBody}
      onClose={closeAuth}
      // 叉放在卡片的正反两面上，翻转时跟着一起转
      closeInContent
    >
      <AuthSwitch
        tab={tab}
        onSwitch={openAuth}
        onDone={(registered) => {
          closeAuth();
          if (registered) router.replace(profileHref(registered));
        }}
      />
    </Dialog>
  );
}
