import type { Metadata } from "next";
import type { ReactNode } from "react";
import styles from "./auth.module.css";

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.shell}>
      <div className={styles.panel}>{children}</div>
    </main>
  );
}
