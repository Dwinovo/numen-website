"use client";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createSceneRenderer, type SceneRenderer } from "./sceneRenderer";
import { createScene, LOOP_SECONDS, loopOpacity, RESTING_TIME, type SceneSpec } from "./scenes";
import { type StepSpan, stepAt, stepLabels } from "./scenes/steps";

interface Options {
  spec: SceneSpec;
  steps: readonly StepSpan[];
  playing: boolean;
  /** 画布会被放大显示时的最大倍数，按它多备像素 */
  oversample: number;
  /** 画这段动画的画布 */
  canvas: RefObject<HTMLCanvasElement | null>;
}

/**
 * 播放一段线条动画。playing 时从 0 开始逐帧循环；停下时停在 RESTING_TIME（画面完整的那一帧）。
 * 每帧直接画到画布上，只有「当前步骤」变化时才通知 React（用于正文关键词高亮）。
 */
export function useScenePlayer({ spec, steps, playing, canvas, oversample }: Options) {
  const scene = useMemo(() => createScene(spec), [spec]);
  const renderer = useRef<SceneRenderer | null>(null);
  const origin = useRef(0);
  const [activeStep, setActiveStep] = useState<string | undefined>();

  useEffect(() => {
    if (!canvas.current) return;
    const created = createSceneRenderer(canvas.current, oversample);
    renderer.current = created;
    return () => {
      created.destroy();
      renderer.current = null;
    };
  }, [canvas, oversample]);

  const draw = useCallback(
    (t: number) => {
      const frame = scene(t);
      renderer.current?.render(
        { shapes: frame.shapes, labels: [...frame.labels, ...stepLabels(t, steps)] },
        loopOpacity(t),
      );
    },
    [scene, steps],
  );

  useEffect(() => {
    if (!playing) {
      draw(RESTING_TIME);
      setActiveStep(undefined);
      return;
    }
    origin.current = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = ((now - origin.current) / 1000) % LOOP_SECONDS;
      draw(t);
      setActiveStep(stepAt(t, steps));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, draw, steps]);

  /** 跳到某个时刻继续播 */
  const seek = useCallback((t: number) => {
    origin.current = performance.now() - t * 1000;
  }, []);

  return { activeStep, seek };
}
