/** 版本号只用 主.次.修订 三段数字，不支持预发布后缀，比较简单也不会有歧义。 */
const PATTERN = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

export const isValidVersion = (v: string) => PATTERN.test(v);

export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

export type VersionBump = "patch" | "minor" | "major";

/** 在 previous 之上的三个候选：修个小问题、加了新内容、大改 */
export function nextVersions(previous: string): Record<VersionBump, string> {
  const [major = 0, minor = 0, patch = 0] = previous.split(".").map(Number);
  return {
    patch: `${major}.${minor}.${patch + 1}`,
    minor: `${major}.${minor + 1}.0`,
    major: `${major + 1}.0.0`,
  };
}
