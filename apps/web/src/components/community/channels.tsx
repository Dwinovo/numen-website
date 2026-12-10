import { Globe, Mail } from "lucide-react";
import {
  BILIBILI,
  BrandIcon,
  type BrandLink,
  brandIconLink,
  DISCORD,
  DOUYIN,
  GITHUB,
  type IconLink,
  QQ,
  TELEGRAM,
  WECHAT,
  X,
  XIAOHONGSHU,
} from "@/components/site/brands";
import { AUTHOR_SITE_URL, CONTACT_EMAIL, QQ_GROUP_URL, WECHAT_ID } from "@/components/site/links";

/** 玩家社区的入口：首屏下面一排大格子，标志下面写名字，点了跳过去 */
export interface CommunityLink extends BrandLink {
  label: string;
}

/** 地址都取自 site/links 与 site/brands，改一处全站跟着变。QQ 没有主页，链的是玩家群 */
export const COMMUNITY_LINKS: readonly CommunityLink[] = [
  { brand: QQ, label: "QQ 群", href: QQ_GROUP_URL },
  { brand: DISCORD, label: DISCORD.label, href: DISCORD.url },
  { brand: GITHUB, label: GITHUB.label, href: GITHUB.url },
];

/**
 * 作者本人的全部联系方式：只有作者一个人，不分事由，访客挑顺手的一种就行。国内常用的在前。
 * 放在「关于作者」卡片里，只摆图标（site/IconLinks）；GitHub 算社区（参与开发），放在首屏下面的社区入口里。
 */
export const AUTHOR_CHANNELS: readonly IconLink[] = [
  {
    key: "wechat",
    mark: <BrandIcon brand={WECHAT} />,
    title: `${WECHAT.label}号 ${WECHAT_ID}（点击复制）`,
    action: { kind: "copy", value: WECHAT_ID },
  },
  {
    key: "email",
    mark: <Mail aria-hidden="true" />,
    title: `邮箱 ${CONTACT_EMAIL}（点击复制）`,
    action: { kind: "copy", value: CONTACT_EMAIL },
  },
  brandIconLink(DOUYIN),
  brandIconLink(BILIBILI),
  brandIconLink(XIAOHONGSHU),
  brandIconLink(X),
  brandIconLink(TELEGRAM),
  {
    key: "site",
    mark: <Globe aria-hidden="true" />,
    title: "个人主页",
    action: { kind: "link", href: AUTHOR_SITE_URL },
  },
];
