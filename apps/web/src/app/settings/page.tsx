import { BIO_MAX, DISPLAY_NAME_MAX } from "@numen/identity";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PasswordForm, PhoneForm, ProfileForm } from "@/components/settings/SettingsForms";
import styles from "@/components/settings/settings.module.css";
import { container } from "@/server/container";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "账号设置 · 言出法随", robots: { index: false } };

/** 账号设置：资料（显示名、简介）、密码、手机号。用户名和邮箱只读 */
export default async function SettingsPage() {
  const viewer = await requireViewer("/settings");
  const settings = await container().identity.accounts.settings(viewer.userId);
  if (!settings) notFound();

  return (
    <main className="gutter">
      <div className={styles.page}>
        <header className={styles.head}>
          <h1>账号设置</h1>
          <p className={styles.lead}>
            用户名 <b>@{settings.username}</b> 注册后不能修改。
          </p>
        </header>

        <section className={styles.card} aria-labelledby="profile">
          <h2 id="profile">资料</h2>
          <ProfileForm
            displayName={settings.displayName}
            bio={settings.bio}
            limits={{ displayName: DISPLAY_NAME_MAX, bio: BIO_MAX }}
          />
        </section>

        <section className={styles.card} aria-labelledby="password">
          <h2 id="password">密码</h2>
          <PasswordForm />
        </section>

        <section className={styles.card} aria-labelledby="phone">
          <h2 id="phone">手机号</h2>
          <PhoneForm current={settings.phone} />
        </section>

        <section className={styles.card} aria-labelledby="email">
          <h2 id="email">邮箱</h2>
          <p className={styles.readonly}>
            <b>{settings.email}</b>
            {settings.emailVerified ? "（已验证）" : "（未验证）"}，用来登录和找回密码。
          </p>
        </section>
      </div>
    </main>
  );
}
