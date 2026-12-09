"use client";
import { useId } from "react";
import styles from "./download.module.css";
import type { Channel } from "./types";

export interface ChannelOption {
  key: Channel;
  label: string;
  /** 这个版本没发这个渠道：位置留着、变灰，点不了 */
  disabled: boolean;
}

/**
 * 渠道单选，照 21st.dev 的 Animated Radio（jatin-yadav05）复刻，紫色换成各渠道的颜色
 * （Release 绿、Beta 蓝、Alpha 琥珀）：竖着一列渠道（顺序和位置由调用方给，固定不变），
 * 左边一道上下淡出的 1px 竖线，选中的那档在线上亮一段光条，带一团模糊的辉光，向右晕开一层淡光；
 * 换选项时光条带回弹地滑过去（同参考：500ms、cubic-bezier(0.37, 1.95, 0.66, 0.56)）。
 * 在文件框里贴着左边缘、上下顶格，没有自己的外框。
 * 底下是原生单选框：键盘上下键切换、自动跳过点不了的档，读屏软件读得出是一组单选。
 */
export function ChannelSwitch({
  label,
  options,
  current,
  onChange,
}: {
  /** 读屏软件读到的这组的名字 */
  label: string;
  options: readonly ChannelOption[];
  current: Channel;
  onChange: (key: Channel) => void;
}) {
  const name = useId();
  const index = options.findIndex((o) => o.key === current);
  return (
    <fieldset className={styles.channels} data-channel={current}>
      <legend className="vh">{label}</legend>
      {options.map((o) => (
        <label key={o.key} className={styles.channel}>
          <input
            className="vh"
            type="radio"
            name={name}
            value={o.key}
            checked={o.key === current}
            disabled={o.disabled}
            onChange={() => onChange(o.key)}
          />
          {o.label}
        </label>
      ))}
      {/* 竖线和光条：光条一档高（各档等高），往下挪几档就是几个自身高度 */}
      <span className={styles.channelTrack} aria-hidden="true">
        <span
          className={styles.channelGlider}
          style={{ height: `${100 / options.length}%`, translate: `0 ${index * 100}%` }}
        >
          <span className={styles.channelGlow} />
          <span className={styles.channelLight} />
        </span>
      </span>
    </fieldset>
  );
}
