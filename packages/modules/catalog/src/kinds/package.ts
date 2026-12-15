import { type PackageFile, type PackageLimits, type Problem, problem, type TextFile } from "./types";

/** 只看路径和大小就能做的检查用到的信息，浏览器在读文件内容之前先用它查一遍 */
export interface FileEntry {
  path: string;
  size: number;
}

const MAX_PATH_LENGTH = 200;
const MAX_DEPTH = 8;
const decoder = new TextDecoder("utf-8", { fatal: true });

/**
 * 所有文件包类资源都要过的通用检查里，不用读内容的部分：数量和大小、路径安全、扩展名、重名。
 * 返回每个文件规范化后的路径（不合格的是 null）。问题的 key 是传进来的原始路径。
 */
export function checkManifest(
  limits: PackageLimits,
  entries: readonly FileEntry[],
): { problems: Problem[]; paths: (string | null)[] } {
  const problems: Problem[] = [];
  if (entries.length === 0) return { problems: [problem("files", "没有文件")], paths: [] };
  if (entries.length > limits.maxFiles) {
    problems.push(problem("files", `最多 ${limits.maxFiles} 个文件，现在有 ${entries.length} 个`));
  }
  const total = entries.reduce((sum, f) => sum + f.size, 0);
  if (total > limits.maxTotalBytes) {
    problems.push(problem("files", `总大小不能超过 ${kb(limits.maxTotalBytes)}，现在是 ${kb(total)}`));
  }

  const seen = new Set<string>();
  const paths = entries.map((entry) => {
    const bad = (message: string) => {
      problems.push(problem("files", message, entry.path));
      return null;
    };
    const path = normalizePath(entry.path);
    if (!path.ok) return bad(`${entry.path}：${path.problem}`);
    // Windows 上大小写不同的两个文件会互相覆盖
    const lower = path.value.toLowerCase();
    if (seen.has(lower)) return bad(`${path.value}：和另一个文件重名（不区分大小写）`);
    seen.add(lower);
    const ext = lower.slice(lower.lastIndexOf("."));
    if (!lower.includes(".") || !limits.extensions.includes(ext)) {
      return bad(`${path.value}：只允许 ${limits.extensions.join(" ")} 文件`);
    }
    if (entry.size > limits.maxFileBytes) return bad(`${path.value}：单个文件不能超过 ${kb(limits.maxFileBytes)}`);
    return path.value;
  });
  return { problems, paths };
}

/**
 * 所有文件包类资源都要过的通用检查：checkManifest 加上内容必须是 UTF-8 文本。
 * 返回规范化后的文本文件；有问题时把所有问题一起列出来。
 */
export function checkPackageFiles(
  limits: PackageLimits,
  files: readonly PackageFile[],
): { ok: true; files: TextFile[] } | { ok: false; problems: Problem[] } {
  const manifest = checkManifest(
    limits,
    files.map((f) => ({ path: f.path, size: f.bytes.byteLength })),
  );
  const problems = [...manifest.problems];
  const texts: TextFile[] = [];
  files.forEach((file, i) => {
    const path = manifest.paths[i];
    if (!path) return;
    let text: string;
    try {
      text = decoder.decode(file.bytes);
    } catch {
      problems.push(problem("files", `${path}：不是 UTF-8 编码的文本`, file.path));
      return;
    }
    if (text.includes("\u0000")) {
      problems.push(problem("files", `${path}：包含二进制内容`, file.path));
      return;
    }
    texts.push({ path, text: text.replace(/^﻿/, "") });
  });
  return problems.length > 0 ? { ok: false, problems } : { ok: true, files: texts };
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
