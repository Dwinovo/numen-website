import type { CSSProperties } from "react";

/** React 的 CSSProperties 不认识自定义属性，演示里大量用 --i、--row 之类给动画传参，这里统一转一下类型 */
export function cssVars(vars: Record<`--${string}`, string | number>): CSSProperties {
  return vars as CSSProperties;
}
