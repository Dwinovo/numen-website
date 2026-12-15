import type { ReactNode } from "react";
import { AccountNav } from "@/components/account/AccountNav";
import styles from "@/components/account/account.module.css";

/**
 * 个人中心（通知、我的发布、我的收藏、个人资料、账号安全）共用的外框：左边栏 + 内容。
 * 有哪些页见 components/account/sections.ts；登录检查在各页里（requireViewer 要知道登录后回哪一页）。
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <main className="gutter">
      <div className={`wrap ${styles.shell}`}>
        <AccountNav />
        <div className={styles.content}>{children}</div>
      </div>
    </main>
  );
}
