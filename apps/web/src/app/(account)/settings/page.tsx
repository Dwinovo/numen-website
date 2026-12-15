import { BIO_MAX, DISPLAY_NAME_MAX } from "@numen/identity";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/account/ui";
import { ProfileForm } from "@/components/settings/SettingsForms";
import { container } from "@/server/container";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "个人资料 · 言出法随", robots: { index: false } };

/** 个人资料：显示名、简介；用户名只读 */
export default async function ProfileSettingsPage() {
  const viewer = await requireViewer("/settings");
  const settings = await container().identity.accounts.settings(viewer.userId);
  if (!settings) notFound();

  return (
    <>
      <PageHead title="个人资料" />
      <ProfileForm
        username={settings.username}
        displayName={settings.displayName}
        bio={settings.bio}
        limits={{ displayName: DISPLAY_NAME_MAX, bio: BIO_MAX }}
      />
    </>
  );
}
