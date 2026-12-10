import type { ReactNode } from "react";
import { Mark } from "@/components/site/Brand";
import { IconLinks } from "@/components/site/IconLinks";
import { ABOUT, AUTHOR, IMPACT, WORKS } from "./author";
import { AUTHOR_CHANNELS } from "./channels";
import styles from "./community.module.css";
import { ServicesStack } from "./services/ServicesStack";
import { SERVICES } from "./services/services";
import { WorkShowcase } from "./WorkShowcase";

/** 介绍大格右下角的星形底纹（about-bento 原版的形状），悬停时慢慢转半圈 */
const BURST =
  "M179.692 5.79814C182.635 -1.93287 193.572 -1.93285 196.515 5.79816L229.505 92.466C231.206 96.9342 236.103 99.2928 240.657 97.8366L328.986 69.5929C336.865 67.0735 343.684 75.6242 339.474 82.7452L292.284 162.574C289.851 166.69 291.061 171.99 295.038 174.642L372.192 226.091C379.075 230.68 376.641 241.343 368.449 242.491L276.613 255.369C271.878 256.033 268.489 260.283 268.895 265.047L276.776 357.445C277.479 365.688 267.625 370.433 261.619 364.744L194.293 300.973C190.821 297.686 185.386 297.686 181.914 300.973L114.588 364.744C108.582 370.433 98.7281 365.688 99.4311 357.445L107.312 265.047C107.718 260.283 104.329 256.033 99.5941 255.369L7.7582 242.491C-0.433812 241.343 -2.86746 230.68 4.01488 226.091L81.1687 174.642C85.1465 171.99 86.3561 166.69 83.9231 162.574L36.7325 82.7452C32.523 75.6242 39.342 67.0735 47.2212 69.5929L135.55 97.8366C140.104 99.2928 145.001 96.9342 146.702 92.4659L179.692 5.79814Z";

/** 作品影响：头一项放主题色大格，其余放深色格 */
const [leadStat, ...moreStats] = IMPACT.stats;

/**
 * 一个区块：标题 + 内容。内容是函数，拿到标题的 id，需要读屏名称的（轮播）用 aria-labelledby 指过来，
 * 标题文字只写一处
 */
function Section({ id, title, children }: { id: string; title: string; children: (titleId: string) => ReactNode }) {
  const titleId = `${id}-title`;
  return (
    <section className="rise-in" aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.sectionTitle}>
        {title}
      </h2>
      {children(titleId)}
    </section>
  );
}

/** 关于作者：照 21st.dev 上 uilayout 的 about-bento，左边大格是介绍，右上两格数据，右下一长格是合作邀请与联系方式 */
function AuthorBento() {
  return (
    <div className={styles.bento}>
      <article className={styles.story}>
        <svg className={styles.burst} viewBox="0 0 377 368" aria-hidden="true">
          <path d={BURST} />
        </svg>
        <div className={styles.storyTop}>
          <div className={styles.who}>
            {/* biome-ignore lint/performance/noImgElement: 固定尺寸的小头像，不需要 next/image 的响应式裁切 */}
            <img className={styles.avatar} src={AUTHOR.avatar} width={56} height={56} alt={AUTHOR.avatarAlt} />
            <div>
              <p className={styles.name}>{AUTHOR.name}</p>
              <p className={styles.role}>
                {AUTHOR.school} · {AUTHOR.roles}
              </p>
            </div>
          </div>
          <h3 className={styles.storyTitle}>{ABOUT.title}</h3>
        </div>
        <div className={styles.paragraphs}>
          {ABOUT.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </article>

      <div className={styles.statLead}>
        <span className={styles.statLabel}>{IMPACT.title}</span>
        <div>
          <span className={styles.statLeadValue}>{leadStat.value}</span>
          <span className={styles.statLeadCaption}>{leadStat.label}</span>
        </div>
      </div>

      <dl className={styles.statMore}>
        {moreStats.map((s) => (
          <div key={s.label}>
            <dd>{s.value}</dd>
            <dt>{s.label}</dt>
          </div>
        ))}
      </dl>

      <div className={styles.invite}>
        <Mark className={styles.inviteMark} />
        <div>
          <p className={styles.inviteTitle}>{ABOUT.invite.title}</p>
          <p className={styles.inviteText}>{ABOUT.invite.text}</p>
        </div>
        <div className={styles.contacts}>
          <IconLinks links={AUTHOR_CHANNELS} className={styles.contact} />
        </div>
      </div>
    </div>
  );
}

/** 「社区交流」页的正文（玩家社区的入口在首屏）：关于作者（含联系方式）、专业能力、代表作品 */
export function CommunityPage() {
  return (
    <div className={styles.sections}>
      <Section id="author" title="关于作者">
        {() => <AuthorBento />}
      </Section>
      <Section id="services" title="专业能力">
        {(titleId) => <ServicesStack services={SERVICES} labelledBy={titleId} />}
      </Section>
      <Section id="works" title="代表作品">
        {(titleId) => <WorkShowcase works={WORKS} labelledBy={titleId} />}
      </Section>
    </div>
  );
}
