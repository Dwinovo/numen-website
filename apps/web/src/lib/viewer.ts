"use client";
import { useSyncExternalStore } from "react";
import { onViewerChanged } from "./viewer-events";

/** 页头用到的「当前的人」 */
export interface ViewerSummary {
  username: string;
  displayName: string;
  /** 能进管理后台 */
  admin: boolean;
  /** 未读通知数 */
  unread: number;
}

/**
 * 浏览器里「当前登录的是谁」，页头各处（账号区、发布按钮、窄屏菜单）共用一份：
 * 第一次有人用时取一次，登录、退出、改资料、读通知（notifyViewerChanged）后重新取。
 * undefined 表示还没取到，null 表示没登录。页面 HTML 本身对所有人一样，所以这些都在浏览器里取。
 */
let current: ViewerSummary | null | undefined;
const listeners = new Set<() => void>();
let started = false;

const load = () =>
  fetch("/api/identity/me", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { viewer: null }))
    .then((d: { viewer: ViewerSummary | null }) => d.viewer)
    .catch(() => null)
    .then((viewer) => {
      current = viewer;
      for (const l of listeners) l();
    });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!started) {
    started = true;
    void load();
    onViewerChanged(() => void load());
  }
  return () => listeners.delete(listener);
};

export const useViewer = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => undefined,
  );
