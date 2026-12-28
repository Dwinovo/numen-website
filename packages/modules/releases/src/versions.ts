/**
 * MC 版本（1.21、1.21.11、26.4.1）和模组版本号（0.1.8、0.1.4.1）都是两到四段数字，按段比大小。
 * 渠道不写进版本号，单独存。
 */
const DOTTED = /^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){1,3}$/;

export const isDottedVersion = (v: string) => DOTTED.test(v);

/** 从大到小排时用 (a, b) => compareDotted(b, a) */
export function compareDotted(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}
