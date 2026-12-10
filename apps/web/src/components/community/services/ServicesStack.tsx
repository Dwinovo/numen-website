"use client";
import { CarouselNav } from "@/components/site/CarouselNav";
import { useCarouselStage } from "@/components/site/useCarousel";
import { useSpringProgress } from "@/components/site/useSpringProgress";
import { ServiceItem } from "./ServiceItem";
import s from "./ServicesStack.module.css";
import { LOOP_SECONDS } from "./scenes";
import type { Service } from "./services";

/*
 * 「专业能力」：左文右动画面板的轮播，照作者主页 dwinovo.cn 的核心服务区
 * （dwinovo-sites 仓库 apps/home/src/components/services，按钮参照 Aceternity 的 Animated Testimonials）。
 * 左右按钮 + 自动播放，每段动画完整播一轮切下一个；切换时面板自下而上裁掉、下一块从放大状态缩回，
 * 文字上移淡出、下方淡入（过渡量见 ServiceItem）。
 */

/** 自动播放间隔：一段线条动画完整播一轮 */
const INTERVAL = LOOP_SECONDS * 1000;

/** labelledBy：区块标题的 id，轮播用它作读屏名称 */
export function ServicesStack({ services, labelledBy }: { services: readonly Service[]; labelledBy: string }) {
  const stage = useCarouselStage({ count: services.length, interval: INTERVAL });
  const progress = useSpringProgress(stage.position);

  return (
    <section ref={stage.rootRef} className={s.stage} aria-roledescription="carousel" aria-labelledby={labelledBy}>
      {services.map((service, i) => (
        <ServiceItem
          key={service.key}
          service={service}
          index={i}
          count={services.length}
          active={stage.index}
          progress={progress}
        />
      ))}
      <CarouselNav className={s.nav} stage={stage} items={services.map((service) => service.title)} />
    </section>
  );
}
