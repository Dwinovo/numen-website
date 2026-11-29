import type { PackageLimits, TextFile } from "@numen/catalog";

export interface UploadedFile {
  path: string;
  bytes: Uint8Array;
}

const MAX_PATH_LENGTH = 200;
const MAX_DEPTH = 8;
const decoder = new TextDecoder("utf-8", { fatal: true });

/**
 * 所有文件包类资源都要过的通用检查：路径安全、数量和大小、扩展名、必须是 UTF-8 文本。
 * 返回规范化后的文本文件；有问题时把所有问题一起列出来。
 */
export function checkPackageFiles(
  limits: PackageLimits,
  uploaded: readonly UploadedFile[],
): { ok: true; files: TextFile[] } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  if (uploaded.length === 0) return { ok: false, problems: ["没有文件"] };
  if (uploaded.length > limits.maxFiles) problems.push(`最多 ${limits.maxFiles} 个文件，现在有 ${uploaded.length} 个`);

  const total = uploaded.reduce((sum, f) => sum + f.bytes.byteLength, 0);
  if (total > limits.maxTotalBytes) problems.push(`总大小不能超过 ${kb(limits.maxTotalBytes)}，现在是 ${kb(total)}`);

  const seen = new Set<string>();
  const files: TextFile[] = [];
  for (const file of uploaded) {
    const path = normalizePath(file.path);
    if (!path.ok) {
      problems.push(`${file.path}：${path.problem}`);
      continue;
    }
    // Windows 上大小写不同的两个文件会互相覆盖
    const lower = path.value.toLowerCase();
    if (seen.has(lower)) problems.push(`${path.value}：和另一个文件重名（不区分大小写）`);
    seen.add(lower);

    const ext = lower.slice(lower.lastIndexOf("."));
    if (!lower.includes(".") || !limits.extensions.includes(ext)) {
      problems.push(`${path.value}：只允许 ${limits.extensions.join(" ")} 文件`);
      continue;
    }
    if (file.bytes.byteLength > limits.maxFileBytes) {
      problems.push(`${path.value}：单个文件不能超过 ${kb(limits.maxFileBytes)}`);
      continue;
    }
    let text: string;
    try {
      text = decoder.decode(file.bytes);
    } catch {
      problems.push(`${path.value}：不是 UTF-8 编码的文本`);
      continue;
    }
    if (text.includes("\u0000")) {
      problems.push(`${path.value}：包含二进制内容`);
      continue;
    }
    files.push({ path: path.value, text: text.replace(/^﻿/, "") });
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, files };
}

function normalizePath(raw: string): { ok: true; value: string } | { ok: false; problem: string } {
  const path = raw.replace(/\\/g, "/").replace(/^(\.\/)+/, "");
  if (path.length === 0 || path.length > MAX_PATH_LENGTH) return { ok: false, problem: "路径为空或太长" };
  if (path.startsWith("/") || /^[a-zA-Z]:/.test(path)) return { ok: false, problem: "不能是绝对路径" };
  // biome-ignore lint/suspicious/noControlCharactersInRegex: 就是要拦控制字符
  if (/[\u0000-\u001f<>:"|?*]/.test(path)) return { ok: false, problem: "路径里有不允许的字符" };
  const segments = path.split("/");
  if (segments.length > MAX_DEPTH) return { ok: false, problem: `目录不能超过 ${MAX_DEPTH} 层` };
  for (const s of segments) {
    if (s === "" || s === "." || s === "..") return { ok: false, problem: "路径不能有空段、. 或 .." };
    if (s.startsWith(".")) return { ok: false, problem: "不能有隐藏文件或目录" };
    if (s.endsWith(" ") || s.endsWith(".")) return { ok: false, problem: "文件名不能以空格或 . 结尾" };
  }
  return { ok: true, value: path };
}

const kb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.ceil(bytes / 1024)}KB`;
