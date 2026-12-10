import { INK, type Label, progress, text } from "./draw";

/** 动画里的一个步骤：名字和在一轮里的起止秒数 */
export interface StepSpan {
  name: string;
  start: number;
  end: number;
}

/** 左下角的当前步骤名：进入时上浮淡入，结束前淡出 */
export function stepLabels(t: number, steps: readonly StepSpan[]): Label[] {
  const labels: Label[] = [];
  for (const step of steps) {
    const shown = progress(t, step.start, step.start + 0.3) * (1 - progress(t, step.end - 0.3, step.end));
    if (shown > 0)
      labels.push(text(80, 518 + (1 - shown) * 8, step.name, shown, { size: 22, fill: INK, fillOpacity: 0.5 }));
  }
  return labels;
}

/** 当前处在哪个步骤 */
export function stepAt(t: number, steps: readonly StepSpan[]): string | undefined {
  return steps.find((s) => t >= s.start && t < s.end)?.name;
}
