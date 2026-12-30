import { isValidResourceName, SUMMARY_MAX, TITLE_MAX } from "../names";
import { parseFrontmatter } from "./frontmatter";
import { type PackageKind, type Problem, problem } from "./types";

const ENTRY = "SKILL.md";
const DESCRIPTION_MAX = 1024;

/**
 * 技能：一个文件夹，根目录必须有 SKILL.md（元信息只有单行的 name 和 description），
 * 其余是可选的参考资料（references/ 等），只能是文本。限制和模组一致：单个文件不超过 256KB。
 */
export const skillKind: PackageKind = {
  key: "skill",
  label: "技能",
  pathSegment: "skills",
  description: "教智能体把已有能力组合起来，做好一类事",
  wordmark: "SKILLS",
  intro:
    "技能是写给智能体看的操作说明，教它用已有的能力完成某一类事情，比如怎样设计一栋房子、怎样打末影龙、怎样驯服和照顾女仆。技能不给智能体新的能力，它只教智能体把已有的能力组合起来用好。",
  delivery: "package",
  fields: {
    name: { use: "derived", fallback: `${ENTRY} 的 name` },
    title: { use: "optional", fallback: "短名" },
    summary: { use: "optional", fallback: `${ENTRY} 的 description` },
  },
  limits: {
    maxFiles: 64,
    maxFileBytes: 256 * 1024,
    maxTotalBytes: 2 * 1024 * 1024,
    extensions: [".md", ".txt", ".lua"],
  },

  inspect(files, input) {
    const problems: Problem[] = [];
    // 文件内容的问题标在文件上（key 是 SKILL.md），和表单不一致的标在短名上
    const fileProblem = (message: string) => problems.push(problem("files", message, ENTRY));
    const entry = files.find((f) => f.path === ENTRY);
    if (!entry) return { ok: false, problems: [problem("files", `根目录必须有 ${ENTRY}`)] };

    const fm = parseFrontmatter(entry.text);
    if (!fm.ok) return { ok: false, problems: [problem("files", `${ENTRY}：${fm.problem}`, ENTRY)] };

    const unknown = [...fm.fields.keys()].filter((k) => k !== "name" && k !== "description");
    if (unknown.length > 0) fileProblem(`${ENTRY} 的元信息只能有 name 和 description，多了 ${unknown.join("、")}`);

    const name = fm.fields.get("name") ?? "";
    if (!name) fileProblem(`${ENTRY} 的元信息缺少 name`);
    else if (!isValidResourceName(name)) {
      fileProblem(`name「${name}」不合格：只能是小写字母、数字、- 和 _，2–64 位，首尾是字母或数字`);
    }
    if (input.name && input.name !== name) {
      problems.push(problem("name", `${ENTRY} 里的 name 是 ${name}，要和短名 ${input.name} 一致`));
    }

    const description = fm.fields.get("description") ?? "";
    if (!description) fileProblem(`${ENTRY} 的元信息缺少 description`);
    else if (description.length > DESCRIPTION_MAX) fileProblem(`description 不能超过 ${DESCRIPTION_MAX} 个字符`);

    if (fm.body.trim() === "") fileProblem(`${ENTRY} 除了元信息还要有正文`);
    if (problems.length > 0) return { ok: false, problems };

    return {
      ok: true,
      meta: {
        name,
        title: (input.title?.trim() || name).slice(0, TITLE_MAX),
        summary: (input.summary?.trim() || description).slice(0, SUMMARY_MAX),
        readmePath: ENTRY,
      },
    };
  },

  install: {
    archiveRoot: (name) => `${name}/`,
    format: "zip",
    directory: "config/numen/client/library/skills/",
  },
};
