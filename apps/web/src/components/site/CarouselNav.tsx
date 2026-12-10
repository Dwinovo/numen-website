import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CSSProperties } from "react";
import styles from "./CarouselNav.module.css";
import type { CarouselStage } from "./useCarousel";

/**
 * 轮播导航（照作者主页 dwinovo.cn，形态参照 Aceternity 的 Animated Testimonials）：左右两个圆钮，
 * 悬停时箭头往外转 12°；旁边一排进度条可点击跳转，当前那一条随自动播放填满，暂停时停在原处。
 */
export function CarouselNav({
  stage,
  items,
  className,
}: {
  stage: Pick<CarouselStage, "index" | "prev" | "next" | "goTo" | "playing" | "interval">;
  /** 每一项的名字，用作进度条按钮的读屏标签 */
  items: readonly string[];
  className?: string | undefined;
}) {
  const { index, prev, next, goTo, playing, interval } = stage;
  return (
    <div className={`${styles.nav} ${className ?? ""}`}>
      <div className={styles.arrows}>
        <button type="button" className={`${styles.arrow} ${styles.prev}`} onClick={prev} aria-label="上一个">
          <ChevronLeft aria-hidden="true" />
        </button>
        <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={next} aria-label="下一个">
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <div className={styles.bars}>
        {items.map((item, i) => (
          <button
            key={item}
            type="button"
            className={styles.bar}
            aria-label={item}
            aria-current={i === index || undefined}
            onClick={() => goTo(i)}
          >
            {i === index && (
              <span
                // 换到新的一项时重新挂载，进度从头开始
                key={index}
                className={styles.fill}
                style={
                  { "--interval": `${interval}ms`, animationPlayState: playing ? "running" : "paused" } as CSSProperties
                }
              />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
