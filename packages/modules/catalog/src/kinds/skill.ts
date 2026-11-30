import { isValidResourceName, SUMMARY_MAX, TITLE_MAX } from "../names";
import { parseFrontmatter } from "./frontmatter";
import type { PackageKind } from "./types";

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
  delivery: "package",
  fields: {
    name: { use: "derived", hint: "取自 SKILL.md 的 name" },
    title: { use: "optional", hint: "不填就用短名" },
    summary: { use: "optional", hint: "不填就用 SKILL.md 的 description" },
  },
  limits: {
    maxFiles: 64,
    maxFileBytes: 256 * 1024,
    maxTotalBytes: 2 * 1024 * 1024,
    extensions: [".md", ".txt", ".lua"],
  },

  inspect(files, input) {
    const problems: string[] = [];
    const entry = files.find((f) => f.path === ENTRY);
    if (!entry) return { ok: false, problems: [`根目录必须有 ${ENTRY}`] };

    const fm = parseFrontmatter(entry.text);
    if (!fm.ok) return { ok: false, problems: [`${ENTRY}：${fm.problem}`] };

    const unknown = [...fm.fields.keys()].filter((k) => k !== "name" && k !== "description");
    if (unknown.length > 0) problems.push(`${ENTRY} 的元信息只能有 name 和 description，多了 ${unknown.join("、")}`);

    const name = fm.fields.get("name") ?? "";
    if (!name) problems.push(`${ENTRY} 的元信息缺少 name`);
    else if (!isValidResourceName(name)) {
      problems.push(`name「${name}」不合格：只能是小写字母、数字、- 和 _，2–64 位，首尾是字母或数字`);
    }
    if (input.name && input.name !== name) problems.push(`短名要和 ${ENTRY} 里的 name 一致（${name}）`);

    const description = fm.fields.get("description") ?? "";
    if (!description) problems.push(`${ENTRY} 的元信息缺少 description`);
    else if (description.length > DESCRIPTION_MAX) problems.push(`description 不能超过 ${DESCRIPTION_MAX} 个字符`);

    if (fm.body.trim() === "") problems.push(`${ENTRY} 除了元信息还要有正文`);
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
    extractTo: (author) => `config/numen/server/skills/${author}/`,
  },
};
