"use client";
import { motion } from "motion/react";
import { type ReactNode, useId, useState } from "react";

export interface Tab {
  key: string;
  /** 标签上显示的内容 */
  tab: ReactNode;
  content: ReactNode;
}

/**
 * 选中的标记从一个标签滑到另一个（只在点击切换时动，悬停不动）。不回弹：
 * 回弹会让标记冲出最边上的标签，标签那一排能横向滚动（窄屏标签多时要滚），冲出去的一瞬间会冒出滚动条。
 */
const SLIDE = { type: "spring", visualDuration: 0.3, bounce: 0 } as const;

/**
 * 站上的分栏切换：一排标签，下面是当前那一栏。选中的标记（.tabs-indicator）在标签之间滑动，
 * 样式由标签那一排的类决定：.tabs 是胶囊，标记是黑底；再加 .tabs-line 是下划线，标记是一道主题色的线
 * （照 21st.dev 的 Animated Navigation Tabs）。
 * 各栏内容都在服务端渲染好、一起发到浏览器，这里只负责切换显示；没开 JS 时停在第一栏。
 * 页面要被 CDN 缓存，所以不用地址参数记当前栏。切过去的那一栏从隐藏变成显示，里面的进场动画会重新播一遍。
 */
export function Tabs({
  tabs,
  label,
  className,
}: {
  tabs: readonly Tab[];
  /** 读屏软件读到的这组标签的名字 */
  label: string;
  /** 加在标签那一排上，调整大小、间距 */
  className?: string | undefined;
}) {
  const [current, setCurrent] = useState(tabs[0]?.key);
  const id = useId();
  return (
    <>
      <div className={className ? `tabs ${className}` : "tabs"} role="tablist" aria-label={label}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`${id}-tab-${t.key}`}
            aria-selected={t.key === current}
            aria-controls={`${id}-panel-${t.key}`}
            onClick={() => setCurrent(t.key)}
          >
            <span className="tabs-label">{t.tab}</span>
            {t.key === current && (
              <motion.span layoutId={`${id}-indicator`} className="tabs-indicator" transition={SLIDE} />
            )}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.key}
          role="tabpanel"
          id={`${id}-panel-${t.key}`}
          aria-labelledby={`${id}-tab-${t.key}`}
          hidden={t.key !== current}
        >
          {t.content}
        </div>
      ))}
    </>
  );
}
