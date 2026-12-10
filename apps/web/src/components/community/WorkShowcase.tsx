"use client";
import { ArrowUpRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { BrandIcon } from "@/components/site/brands";
import { CarouselNav } from "@/components/site/CarouselNav";
import { pointerSide, SIDE_VECTOR } from "@/components/site/pointerSide";
import { useCarouselStage } from "@/components/site/useCarousel";
import type { Work } from "./author";
import { BlurText } from "./BlurText";
import { segmentsOf } from "./keywords";
import styles from "./WorkShowcase.module.css";

/*
 * 代表作品轮播，照作者主页 dwinovo.cn 的作品区（dwinovo-sites 仓库 apps/home/src/components/works，
 * 那边参照 Namer UI 的 ProjectShowcase 与 Aceternity 的 Animated Testimonials）：
 * 左边宣传图叠成一摞，当前那张跳到最上面；右边介绍跟着切换；左右按钮、进度条、自动播放。
 */

/** 自动播放间隔：介绍约百字，给足阅读时间 */
const INTERVAL = 8000;
const SITE_LABEL = "访问官网";

/** 每次切换，后面几张图重新「随机」倾斜一次，-10° ~ 10°（固定的伪随机，结果稳定可复现） */
const tiltOf = (active: number, i: number) => (((active + 1) * 37 + (i + 1) * 101 + active * i * 17) % 21) - 10;

/** 弹簧：临界阻尼附近，不来回晃，中途被打断也连贯 */
const CARD_SPRING = { type: "spring", stiffness: 220, damping: 30 } as const;
/**
 * 当前这张：0.4 秒上跳，0.2 秒到最高点；透明度 0.15 秒内到 1，赶在最高点压到最上层之前变实，
 * 不透出下面那张（层级交换见 CSS 里 z-index 的延迟过渡）
 */
const LIFT = {
  transform: { duration: 0.4, ease: "easeInOut" },
  opacity: { duration: 0.15, ease: "easeOut" },
} as const;
/** 其余几张：用弹簧归位；刚让位的那张等 0.2 秒退到后面了再变淡，免得还压在上面时就透出后面那张 */
const SETTLE = {
  transform: CARD_SPRING,
  opacity: { duration: 0.2, ease: "easeOut", delay: 0.2 },
} as const;

/** 卡片姿态写成一条完整的 transform（函数顺序固定，便于插值，也能交给合成线程） */
const pose = (y: number, z: number, rotate: number, scale: number) =>
  `perspective(1000px) translate3d(0px, ${y}px, ${z}px) rotate(${rotate}deg) scale(${scale})`;

/**
 * 宣传图外面包一层官网链接（只有当前这张、且有官网时）。右下角常驻一枚白底的 ↗；
 * 方向感知悬停（site/pointerSide）：悬停时图片被推向鼠标进来的反方向、压暗，「访问官网」和网址从进来的那边滑出。
 * 方向直接写进元素的 CSS 变量（不走 React 状态），和 :hover 同一帧生效
 */
function CoverLink({ site, children }: { site: string | undefined; children: ReactNode }) {
  if (!site) return children;
  const onEnter = (event: MouseEvent<HTMLAnchorElement>) => {
    const [x, y] = SIDE_VECTOR[pointerSide(event)];
    event.currentTarget.style.setProperty("--enter-x", String(x));
    event.currentTarget.style.setProperty("--enter-y", String(y));
  };
  return (
    <a
      className={styles.coverLink}
      href={site}
      target="_blank"
      rel="noopener"
      aria-label={SITE_LABEL}
      onMouseEnter={onEnter}
    >
      {children}
      <span className={styles.coverHint} aria-hidden="true">
        <span className={styles.coverHintLabel}>
          <span className={styles.coverHintText}>
            <span>{SITE_LABEL}</span>
          </span>
          <span className={styles.coverHintIcon}>
            <ArrowUpRight />
          </span>
        </span>
        <span className={styles.coverHintHost}>
          <span>{new URL(site).host}</span>
        </span>
      </span>
    </a>
  );
}

/**
 * 文字翻滚（照 Skiper UI 的 Text Roll）：每个字下面藏一份自己（::after），悬停时逐字错开 35ms 往上滚一行。
 * 由外层链接的 :hover 触发，见 CSS 的 .titleLink
 */
function TextRoll({ text }: { text: string }) {
  return (
    <span className={styles.roll} aria-hidden="true">
      {Array.from(text).map((char, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 同一个标题里的字顺序固定，可能重复，只能按位置区分
        <span key={i} className={styles.rollChar} data-char={char} style={{ "--i": i } as CSSProperties}>
          {char}
        </span>
      ))}
    </span>
  );
}

/** 一件作品：叠放的图片卡和右边的介绍，返回两个兄弟节点，由外层网格决定摆放 */
function WorkItem({ work, index, count, active }: { work: Work; index: number; count: number; active: number }) {
  const reduce = useReducedMotion() ?? false;
  const on = index === active;

  const card = on
    ? // 当前这张转正并上跳 80px（null 表示从当前姿态出发）
      { opacity: 1, transform: reduce ? pose(0, 0, 0, 1) : [null, pose(-80, 0, 0, 1), pose(0, 0, 0, 1)] }
    : { opacity: 0.7, transform: pose(0, -100, tiltOf(active, index), 0.95) };

  // 文字先出后进：离开的立即淡出，进来的等 0.2 秒；方向随前后位置
  const textVars = {
    "--text-opacity": on ? 1 : 0,
    "--text-y": on ? "0px" : `${index < active ? 20 : -20}px`,
    "--text-delay": on ? "0.2s" : "0s",
    "--text-visibility": on ? "visible" : "hidden",
    "--text-visibility-delay": on ? "0s" : "0.2s",
  } as CSSProperties;

  return (
    <>
      <motion.div
        className={styles.card}
        style={{ zIndex: on ? count + 2 : count - index }}
        initial={false}
        animate={card}
        transition={reduce ? { duration: 0 } : on ? LIFT : SETTLE}
        aria-hidden={!on}
      >
        <CoverLink site={on ? work.site : undefined}>
          {/* biome-ignore lint/performance/noImgElement: 静态宣传图已按卡片尺寸压过，不需要 next/image */}
          <img
            className={styles.cover}
            src={work.cover}
            width={1600}
            height={900}
            alt={work.coverAlt}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        </CoverLink>
      </motion.div>

      <div className={styles.text} style={textVars} aria-hidden={!on}>
        <h3 className={styles.name}>
          {/* 有官网的作品：标题就是官网链接，悬停时文字翻滚、底下划出一道线 */}
          {work.site ? (
            <a
              className={styles.titleLink}
              href={work.site}
              title={SITE_LABEL}
              aria-label={`${work.name} · ${SITE_LABEL}`}
              target="_blank"
              rel="noopener"
              tabIndex={on ? 0 : -1}
            >
              <TextRoll text={work.name} />
            </a>
          ) : (
            <span>{work.name}</span>
          )}
        </h3>
        <div className={styles.roleLine}>
          <p className={styles.role}>{work.role}</p>
          {work.links.length > 0 && (
            <span className={styles.links}>
              {work.links.map((link) => (
                <a
                  key={link.brand.key}
                  href={link.href}
                  title={link.brand.label}
                  aria-label={link.brand.label}
                  target="_blank"
                  rel="noopener"
                  tabIndex={on ? 0 : -1}
                >
                  <BrandIcon brand={link.brand} />
                </a>
              ))}
            </span>
          )}
        </div>
        <BlurText className={styles.quote} segments={segmentsOf(work.quote)} tip={work.tip} play={on && !reduce} />
        <dl className={styles.stats}>
          {work.stats.map((stat) => (
            <div key={stat.label} className={styles.stat}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}

/** labelledBy：区块标题的 id，轮播用它作读屏名称 */
export function WorkShowcase({ works, labelledBy }: { works: readonly Work[]; labelledBy: string }) {
  const stage = useCarouselStage({ count: works.length, interval: INTERVAL });

  return (
    <section ref={stage.rootRef} className={styles.stage} aria-roledescription="carousel" aria-labelledby={labelledBy}>
      {works.map((work, i) => (
        <WorkItem key={work.key} work={work} index={i} count={works.length} active={stage.index} />
      ))}
      <CarouselNav className={styles.nav} stage={stage} items={works.map((work) => work.name)} />
    </section>
  );
}
