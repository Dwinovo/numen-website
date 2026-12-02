"use client";
import { useSyncExternalStore } from "react";

/** 卡片的三个面：登录、注册（正面左右切换），找回密码（翻到背面） */
export type AuthTab = "login" | "register" | "reset";

/**
 * 站内登录/注册弹窗的开关（像 B 站那样）：只是页面上盖一层，地址不变，刷新后就没了。
 * 哪里需要登录就调 openAuth()，弹窗本身由根布局里的 AuthDialogHost 渲染，全站只有一个。
 * 直接打开的地址（服务端「先登录」的跳转、邮件里的链接）走独立的 /login、/register 页面。
 */
let current: AuthTab | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

export function openAuth(tab: AuthTab = "login") {
  current = tab;
  emit();
}

export function closeAuth() {
  if (current === null) return;
  current = null;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 当前开着哪个标签，没开是 null */
export function useAuthDialog(): AuthTab | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
