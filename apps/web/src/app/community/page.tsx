import type { Metadata } from "next";
import { CommunityLinks } from "@/components/community/CommunityLinks";
import { CommunityPage } from "@/components/community/CommunityPage";
import { COMMUNITY_LINKS } from "@/components/community/channels";
import styles from "@/components/community/community.module.css";
import { PageHero } from "@/components/site/PageHero";

export const metadata: Metadata = {
  title: "社区交流 · 言出法随",
  description: "加入言出法随（Numen）的玩家社区（QQ 群、Discord），在 GitHub 上反馈问题、参与开发，或联系作者。",
};

export default function Community() {
  return (
    <main className={`gutter ${styles.page}`}>
      <div className="wrap">
        <PageHero
          wordmark="COMMUNITY"
          label="社区交流"
          intro="言出法随的成长，离不开社区中每一位贡献者与玩家。欢迎加入社区中与其他玩家交流玩法、分享作品、互相答疑；也欢迎反馈问题、提出建议或提交代码，与我们一同完善言出法随。"
        />
        <CommunityLinks links={COMMUNITY_LINKS} />
        <CommunityPage />
      </div>
    </main>
  );
}
