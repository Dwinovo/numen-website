import { metaFromInput } from "./meta";
import { type PackageKind, type Problem, problem } from "./types";

/**
 * 人设：一个 Markdown 文件（身份、性格、说话风格、示例对话……）。
 * 文件里没有元信息，短名、显示名、简介由发布者在表单里填，显示名默认取文件名。
 * 具体字段等模组那边定了再加检查。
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
    extensions: [".md"],
  },

  inspect(files, input) {
    const file = files[0];
    if (files.length !== 1 || !file) return { ok: false, problems: [problem("files", "人设只能是一个 .md 文件")] };
    const problems: Problem[] = [];
    if (file.path.includes("/")) problems.push(problem("files", "人设文件要放在根目录", file.path));
    if (file.text.trim() === "") problems.push(problem("files", "人设文件是空的", file.path));
    const meta = metaFromInput(input, file.path.replace(/\.md$/i, ""));
    if (!meta.ok) problems.push(...meta.problems);
    if (problems.length > 0 || !meta.ok) return { ok: false, problems };
    return { ok: true, meta: { ...meta.meta, readmePath: file.path } };
  },

  install: {
    format: "markdown",
    directory: "config/numen/client/library/persona/",
    fileName: (name) => `${name}.md`,
  },
};
