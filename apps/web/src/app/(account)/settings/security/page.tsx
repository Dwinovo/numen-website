import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/account/ui";
import { LoginMethods, Sessions } from "@/components/settings/Security";
import { container } from "@/server/container";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "账号安全 · 言出法随", robots: { index: false } };

/** 账号安全：登录方式（邮箱、手机号、密码）和登录设备 */
export default async function SecuritySettingsPage() {
  const viewer = await requireViewer("/settings/security");
  const settings = await container().identity.accounts.settings(viewer.userId);
  if (!settings) notFound();

  return (
    <>
      <PageHead title="账号安全" />
      <LoginMethods email={settings.email} emailVerified={settings.emailVerified} phone={settings.phone} />
      <Sessions />
    </>
  );
}
