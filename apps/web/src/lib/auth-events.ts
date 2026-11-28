"use client";

/**
 * 登录状态变了（登录、注册、退出）就广播一下，页头的账号区收到后重新取。
 * 页头在客户端跳转时不会重新挂载，不通知的话会一直显示旧状态。
 */
const EVENT = "numen:auth-changed";

export const notifyAuthChanged = () => window.dispatchEvent(new Event(EVENT));

export function onAuthChanged(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
