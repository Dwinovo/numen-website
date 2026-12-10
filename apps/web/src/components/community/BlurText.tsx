"use client";
import { type AnimationEvent, useState } from "react";
import styles from "./BlurText.module.css";
import type { Segment } from "./keywords";

/** 首组的延迟与每个字的间隔（秒），照作者主页 */
const START = 0.2;
const STEP = 0.01;
/**
 * 每几个字一组浮现。逐字各带一个动画，一段介绍就有上百个图层同时在跑，高刷屏会掉帧；
 * 分组后降到四分之一，浮现的节奏仍按每组首字的位置算
 */
const GROUP = 4;

interface Piece {
  text: string;
  /** 这一组首字在全文里的序号，决定它什么时候出现 */
  index: number;
}

function piecesOf(text: string, first: number): Piece[] {
  const chars = Array.from(text);
  const pieces: Piece[] = [];
  for (let i = 0; i < chars.length; i += GROUP) {
    pieces.push({ text: chars.slice(i, i + GROUP).join(""), index: first + i });
  }
  return pieces;
}

/**
 * 作品介绍（照作者主页 dwinovo.cn）：切到这一项时文字依次浮现，高亮词带悬停提示（触屏上点按聚焦显示）。
 * 分组用行内元素，折行和普通文字一样；播完换回普通文字，不留带动画的节点。
 */
export function BlurText({
  segments,
  tip,
  play,
  className,
}: {
  segments: readonly Segment[];
  tip?: string | undefined;
  play: boolean;
  /** 段落本身的版式（字号、行距、间距）由使用方定 */
  className?: string | undefined;
}) {
  const [settled, setSettled] = useState(!play);
  // play 变化时在渲染中同步重置，免得先闪一帧完整文字再开始动画
  const [lastPlay, setLastPlay] = useState(play);
  if (play !== lastPlay) {
    setLastPlay(play);
    setSettled(!play);
  }

  const total = segments.reduce((n, seg) => n + Array.from(seg.text).length, 0);
  const onAnimationEnd = (e: AnimationEvent) => {
    if ((e.target as HTMLElement).dataset.last !== undefined) setSettled(true);
  };

  let offset = 0;
  return (
    <p className={className} onAnimationEnd={settled ? undefined : onAnimationEnd}>
      {segments.map((seg) => {
        const first = offset;
        offset += Array.from(seg.text).length;
        const content = settled
          ? seg.text
          : piecesOf(seg.text, first).map((piece) => (
              <span
                key={piece.index}
                className={styles.piece}
                data-last={piece.index + Array.from(piece.text).length === total || undefined}
                style={{ animationDelay: `${(START + piece.index * STEP).toFixed(2)}s` }}
              >
                {piece.text}
              </span>
            ));
        if (!seg.keyword) return <span key={first}>{content}</span>;
        return (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: 高亮词带提示，触屏和键盘要能聚焦才看得到
          <span key={first} className={styles.highlight} tabIndex={0}>
            {content}
            {tip && (
              <span className={styles.tip} role="tooltip">
                {tip}
              </span>
            )}
          </span>
        );
      })}
    </p>
  );
}
