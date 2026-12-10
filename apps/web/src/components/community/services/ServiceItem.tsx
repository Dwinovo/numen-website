"use client";
import { useReducedMotion } from "motion/react";
import { type CSSProperties, useCallback, useMemo, useRef } from "react";
import { useInView } from "@/components/site/useInView";
import { type ProgressStore, useProgressEffect } from "@/components/site/useSpringProgress";
import { KeywordText } from "./KeywordText";
import s from "./ServicesStack.module.css";
import { clamp01, lerp } from "./scenes/draw";
import type { Service } from "./services";
import { useScenePlayer } from "./useScenePlayer";

interface Props {
  service: Service;
  index: number;
  count: number;
  /** 当前是第几项 */
  active: number;
  progress: ProgressStore;
}

/** 面板画面的放大倍数：当前这一项停在 1.2，进来之前从 1.5 缩过来 */
const RESTING_SCALE = 1.2;
const ENTERING_SCALE = 1.5;

const easeInOutQuad = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

const wrap = (x: number, n: number) => ((x % n) + n) % n;

/**
 * 第 i 项随进度 g 的状态，按定稿：文字离开时上移淡出、进入时稍晚从下方淡入；
 * 面板在自己那一段里自下而上被裁掉，前一段里从 1.5 缩到 1.2，自己那一段再缩到 1.0。
 *
 * g 是不回绕的位置（见 useCarousel 的 position），每一项看的是它和 g 的环形距离 d：
 * d = 0 正在显示，d ∈ (0, 1) 正在离开，d ∈ (-1, 0) 正在进来。这样首尾相接处也只和相邻项过渡。
 */
function transitionState(g: number, i: number, count: number) {
  const d = wrap(g - i + count / 2, count) - count / 2;
  let opacity = 1;
  let y = 0;
  if (d > 0) {
    const e = easeInOutQuad(clamp01(d / 0.42));
    opacity = 1 - e;
    y = -14 * e;
  } else if (d < 0) {
    const e = easeInOutQuad(clamp01((d + 1 - 0.58) / 0.42));
    opacity = e;
    y = 14 * (1 - e);
  }
  // 当前屏在最上面，往后依次叠在下面；任一时刻只有当前屏和它下面那一屏看得见，其余不参与合成
  const depth = wrap(i - Math.floor(g + 1e-6), count);
  return {
    opacity,
    y,
    panelVisible: depth <= 1,
    textZ: wrap(Math.round(g), count) === i ? 2 : 1,
    panelZ: count - depth,
    clip: d >= 0 ? clamp01(d) * 100 : 0,
    scale: d >= 0 ? lerp(RESTING_SCALE, 1, clamp01(d)) : lerp(ENTERING_SCALE, RESTING_SCALE, clamp01(d + 1)),
  };
}

/** 服务端渲染用的初始态（g = 0），写成 CSS 变量；水合后由逐帧写入的内联样式覆盖 */
function initialVars(i: number, count: number): CSSProperties {
  const v = transitionState(0, i, count);
  return {
    "--text-opacity": v.opacity,
    "--text-visibility": v.opacity > 0.01 ? "visible" : "hidden",
    "--text-y": `${v.y}px`,
    "--text-z": v.textZ,
    "--panel-z": v.panelZ,
    "--panel-visibility": v.panelVisible ? "visible" : "hidden",
    "--panel-clip": `${v.clip}%`,
    "--panel-scale": v.scale,
  } as CSSProperties;
}

/** 一项服务：左边的文字和右边的动画面板。返回两个兄弟节点，由父级网格决定摆放 */
export function ServiceItem({ service, index, count, active, progress }: Props) {
  const reduce = useReducedMotion() ?? false;
  const textRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const inView = useInView(panelRef, 0.3);

  // 切换过渡：逐帧直接写合成层属性，写在各自的元素上（不写会被继承的变量，免得整棵子树重算样式）
  useProgressEffect(progress, (g) => {
    const v = transitionState(g, index, count);
    const text = textRef.current;
    if (text) {
      text.style.opacity = String(v.opacity);
      text.style.visibility = v.opacity > 0.01 ? "visible" : "hidden";
      text.style.transform = `translate3d(0, ${v.y}px, 0)`;
      text.style.zIndex = String(v.textZ);
    }
    const panel = panelRef.current;
    if (panel) {
      panel.style.zIndex = String(v.panelZ);
      panel.style.visibility = v.panelVisible ? "visible" : "hidden";
    }
    // 自下而上裁掉：外层上移、内层等量下移，画面不动、可见窗口上移——全程只有 transform
    if (revealRef.current) revealRef.current.style.transform = `translate3d(0, ${-v.clip}%, 0)`;
    if (canvasRef.current) canvasRef.current.style.transform = `translate3d(0, ${v.clip}%, 0) scale(${v.scale})`;
  });
  const initial = useMemo(() => initialVars(index, count), [index, count]);

  // 只有当前这一项、而且看得见时才播放
  const current = index === active;
  const playing = current && inView && !reduce;
  const { activeStep, seek } = useScenePlayer({
    spec: service.scene,
    steps: service.steps,
    playing,
    canvas: sceneRef,
    // 画面会被放大显示，画布按最大倍数多备一些像素，放大后不发糊
    oversample: ENTERING_SCALE,
  });
  const onSeek = useCallback(
    (name: string) => {
      const step = service.steps.find((st) => st.name === name);
      if (step) seek(step.start + 0.05);
    },
    [service.steps, seek],
  );

  const label = `${service.title}：${service.steps.map((st) => st.name).join("、")}`;

  return (
    <>
      <div ref={textRef} className={s.text} style={initial} aria-hidden={!current}>
        <h3 className={s.title}>{service.title}</h3>
        <p className={s.lead}>{service.lead}</p>
        <KeywordText
          segments={service.segments}
          activeStep={playing ? activeStep : undefined}
          onSeek={playing ? onSeek : undefined}
        />
      </div>
      <div ref={panelRef} className={s.panel} style={initial} aria-hidden={!current}>
        <div className={s.frame}>
          <div ref={revealRef} className={s.reveal}>
            <div ref={canvasRef} className={s.canvas} style={{ background: service.tint }}>
              <canvas ref={sceneRef} className={s.scene} role="img" aria-label={label} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
