"use client";

/**
 * 当前的人的状态变了（登录、注册、退出、改了显示名、读了通知）就广播一下，
 * 页头账号区、评论区等在浏览器里取状态的地方收到后重新取。
 * 页头在客户端跳转时不会重新挂载，不通知的话会一直显示旧状态。
 */
const EVENT = "numen:viewer-changed";

export const notifyViewerChanged = () => window.dispatchEvent(new Event(EVENT));

export function onViewerChanged(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
