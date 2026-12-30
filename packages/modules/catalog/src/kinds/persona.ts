import { metaFromInput } from "./meta";
import { MARKDOWN_EXTENSION, markdownStem } from "./package";
import { type PackageKind, type Problem, problem } from "./types";

/**
 * 单个 Markdown 文件。原名决定本地身份，全文作为提示词，发布信息只取自表单。
 */
export const personaKind: PackageKind = {
  key: "persona",
  label: "人设",
  pathSegment: "personas",
  description: "智能体的性格、说话风格和背景",
  wordmark: "PERSONAS",
  intro: "人设是一段描述性格、说话风格和背景的文字，会原样写进模型的系统提示词。",
  delivery: "package",
  fields: {
    name: { use: "required" },
    title: { use: "optional", fallback: "文件名" },
    summary: { use: "required" },
  },
  limits: {
    maxFiles: 1,
    maxFileBytes: 32 * 1024,
    maxTotalBytes: 32 * 1024,
    extensions: [MARKDOWN_EXTENSION],
  },

  inspect(files, input) {
    const file = files[0];
    if (files.length !== 1 || !file) return { ok: false, problems: [problem("files", "人设只能是一个 .md 文件")] };
    const problems: Problem[] = [];
    if (!/[^\p{White_Space}\uFEFF]/u.test(file.text)) problems.push(problem("files", "人设文件是空的", file.path));
    const meta = metaFromInput(input, markdownStem(file.path));
    if (!meta.ok) problems.push(...meta.problems);
    if (problems.length > 0 || !meta.ok) return { ok: false, problems };
    return { ok: true, meta: { ...meta.meta, readmePath: file.path } };
  },

  install: {
    format: "markdown",
    directory: "config/numen/client/library/persona/",
  },
};
