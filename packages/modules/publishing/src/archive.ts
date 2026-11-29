import { createHash } from "node:crypto";
import type { TextFile } from "@numen/catalog";
import { zipSync } from "fflate";

// 固定时间戳和顺序：同样的内容永远打出同样的压缩包，SHA-256 也就稳定
const FIXED_MTIME = new Date("2020-01-01T00:00:00Z");
const encoder = new TextEncoder();

export const sha256 = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

/** 打成 zip。root 是压缩包里的目录前缀（如 `building_design/`），空字符串表示放在根目录。 */
export function buildArchive(files: readonly TextFile[], root: string): Uint8Array {
  const entries: Record<string, [Uint8Array, { mtime: Date }]> = {};
  for (const file of [...files].sort((a, b) => (a.path < b.path ? -1 : 1))) {
    entries[`${root}${file.path}`] = [encoder.encode(file.text), { mtime: FIXED_MTIME }];
  }
  return zipSync(entries, { level: 9 });
}
