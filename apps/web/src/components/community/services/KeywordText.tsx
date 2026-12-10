import { memo } from "react";
import type { Segment } from "../keywords";
import s from "./ServicesStack.module.css";

interface Props {
  segments: readonly Segment[];
  /** 动画当前步骤；与它同名的关键词高亮 */
  activeStep: string | undefined;
  /** 悬停、聚焦或点按关键词时，让动画跳到这一步；为空表示当前不可交互 */
  onSeek: ((step: string) => void) | undefined;
}

/** 服务正文：普通文字 + 与动画同步的关键词。动画逐帧刷新，这里只在高亮的步骤变了才重渲染 */
export const KeywordText = memo(function KeywordText({ segments, activeStep, onSeek }: Props) {
  return (
    <p className={s.body}>
      {segments.map((seg, i) => {
        // biome-ignore lint/suspicious/noArrayIndexKey: 切出来的片段顺序固定，不会重排
        if (!seg.keyword) return <span key={i}>{seg.text}</span>;
        const seek = onSeek ? () => onSeek(seg.text) : undefined;
        return (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: 同上
            key={i}
            type="button"
            className={s.keyword}
            data-active={seg.text === activeStep || undefined}
            tabIndex={onSeek ? 0 : -1}
            onMouseEnter={seek}
            onFocus={seek}
            onClick={seek}
          >
            {seg.text}
          </button>
        );
      })}
    </p>
  );
});
