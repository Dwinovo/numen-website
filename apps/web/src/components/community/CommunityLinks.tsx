"use client";
import { useAnimate } from "motion/react";
import { BrandIcon } from "@/components/site/brands";
import { pointerSide, type Side } from "@/components/site/pointerSide";
import type { CommunityLink } from "./channels";
import styles from "./community.module.css";

/**
 * 鼠标从哪条边进来（site/pointerSide），主题色就从那边铺满格子；从哪条边出去，就往那边收走
 * （照 21st.dev 上 kamaleshsa 的 clip-path-links，裁切多边形与原版相同）
 */
const NO_CLIP = "polygon(0 0, 100% 0, 100% 100%, 0% 100%)";
const BOTTOM_RIGHT_CLIP = "polygon(0 0, 100% 0, 0 0, 0% 100%)";
const TOP_RIGHT_CLIP = "polygon(0 0, 0 100%, 100% 100%, 0% 100%)";
const BOTTOM_LEFT_CLIP = "polygon(100% 100%, 100% 0, 100% 100%, 0 100%)";
const TOP_LEFT_CLIP = "polygon(0 0, 100% 0, 100% 100%, 100% 0)";

const ENTRANCE: Record<Side, string[]> = {
  left: [BOTTOM_RIGHT_CLIP, NO_CLIP],
  bottom: [BOTTOM_RIGHT_CLIP, NO_CLIP],
  top: [BOTTOM_RIGHT_CLIP, NO_CLIP],
  right: [TOP_LEFT_CLIP, NO_CLIP],
};
const EXIT: Record<Side, string[]> = {
  left: [NO_CLIP, TOP_RIGHT_CLIP],
  bottom: [NO_CLIP, TOP_RIGHT_CLIP],
  top: [NO_CLIP, TOP_RIGHT_CLIP],
  right: [NO_CLIP, BOTTOM_LEFT_CLIP],
};

function LinkBox({ link }: { link: CommunityLink }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  // 格子里的内容画两层：底下一层平时可见，上面一层主题色底、被裁切藏起来，悬停时按方向铺开
  const content = (
    <>
      <BrandIcon brand={link.brand} />
      <span className={styles.linkLabel}>{link.label}</span>
    </>
  );
  return (
    <a
      className={styles.linkBox}
      href={link.href}
      target="_blank"
      rel="noopener"
      onMouseEnter={(e) => animate(scope.current, { clipPath: ENTRANCE[pointerSide(e)] })}
      onMouseLeave={(e) => animate(scope.current, { clipPath: EXIT[pointerSide(e)] })}
    >
      {content}
      <span ref={scope} className={styles.linkFill} style={{ clipPath: BOTTOM_RIGHT_CLIP }} aria-hidden="true">
        {content}
      </span>
    </a>
  );
}

/** 社区页首屏下面的一排大格子：QQ 群、Discord、GitHub */
export function CommunityLinks({ links }: { links: readonly CommunityLink[] }) {
  return (
    <nav className={`rise-in ${styles.links}`} aria-label="加入社区">
      {links.map((l) => (
        <LinkBox key={l.brand.key} link={l} />
      ))}
    </nav>
  );
}
