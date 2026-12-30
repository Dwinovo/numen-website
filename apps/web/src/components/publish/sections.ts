import {
  isValidResourceName,
  markdownStem,
  type Problem,
  type ProblemField,
  type PublishInput,
  type ResourceKind,
  type ResourceMeta,
} from "@numen/catalog/rules";

/**
 * 发布表单分成几步，每一步的状态和「提交前检查」里的一行都从同一份检查结果算出来（见 useDraft），
 * 不在界面上另写一套规则。这里只做归类和措辞，不认具体的资源类型。
 */

export type MetaField = "name" | "title" | "summary";
export const META_FIELDS: readonly MetaField[] = ["name", "title", "summary"];
export const META_LABELS: Record<MetaField, string> = { name: "短名", title: "显示名", summary: "简介" };

/** 只建议网址短名。不能让默认值把首发变成自己已有资源的更新。 */
export function suggestName(fileName: string, taken: ReadonlySet<string>) {
  const name = markdownStem(fileName)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  if (isValidResourceName(name) && !taken.has(name)) return name;
  let candidate: string;
  do {
    candidate = `persona-${crypto.randomUUID().slice(0, 8)}`;
  } while (taken.has(candidate));
  return candidate;
}

/** 接上一个名词短语，开头是英文时中间空一格：「取自文件名」「取自 SKILL.md 的 name」 */
export const phrase = (prefix: string, noun: string) => `${prefix}${/^[\x21-\x7e]/.test(noun) ? " " : ""}${noun}`;

/** todo：还没填；bad：填了但不对；ok：没问题 */
export type StepState = "todo" | "ok" | "bad";

export interface Section {
  key: "kind" | "content" | "meta" | "version";
  state: StepState;
  text: string;
  /** 右边的小字，如 6 / 64 */
  count?: string;
}

const CONTENT_FIELDS: readonly ProblemField[] = ["files", "links"];
const VERSION_FIELDS: readonly ProblemField[] = ["version", "license"];

export interface SummaryInput {
  kind: ResourceKind;
  /** 表单里填的（未去空白） */
  values: Record<MetaField, string>;
  /** 发新版本时锁定的短名 */
  lockedName: string | null;
  /** 选了几个文件 / 填了几个链接 */
  given: number;
  problems: readonly Problem[];
  meta: ResourceMeta | null;
  version: string;
  previous: string | null;
}

/** 这一项由作者自己填，并且还空着：它的问题算「还没填」，不标红 */
export function isPending(field: ProblemField, input: Pick<SummaryInput, "kind" | "values" | "lockedName">) {
  if (!(META_FIELDS as readonly string[]).includes(field)) return false;
  const f = field as MetaField;
  if (input.kind.fields[f].use !== "required" || (f === "name" && input.lockedName)) return false;
  return input.values[f].trim() === "";
}

/** 交给检查和提交的元信息：不用填的不传，空的不传，锁定的短名总是传（服务器据此确认是同一个资源） */
export function publishInput(kind: ResourceKind, values: Record<MetaField, string>, lockedName: string | null) {
  const input: PublishInput = {};
  for (const f of META_FIELDS) {
    const value = values[f].trim();
    if (kind.fields[f].use !== "derived" && value) input[f] = value;
  }
  if (lockedName) input.name = lockedName;
  return input;
}

export function summarize(input: SummaryInput): { sections: Section[]; shown: Problem[]; ready: boolean } {
  const { kind } = input;
  // 还空着的必填项不报错，只算没做完；其余的问题都显示出来
  const shown = input.problems.filter((p) => !isPending(p.field, input));
  const first = (fields: readonly ProblemField[]) => shown.find((p) => fields.includes(p.field));
  const isPackage = kind.delivery === "package";
  const limit = isPackage ? kind.limits.maxFiles : kind.maxLinks;

  const contentProblem = first(CONTENT_FIELDS);
  const content: Section =
    input.given === 0
      ? { key: "content", state: "todo", text: isPackage ? "选好文件" : "至少填一个下载链接" }
      : contentProblem
        ? { key: "content", state: "bad", text: contentProblem.message }
        : {
            key: "content",
            state: "ok",
            text: isPackage ? "文件都没问题" : `${input.given} 个下载链接`,
            count: `${input.given} / ${limit}`,
          };

  const metaProblem = first(META_FIELDS);
  const empty = META_FIELDS.filter((f) => kind.fields[f].use === "required" && isPending(f, input));
  const meta: Section = metaProblem
    ? { key: "meta", state: "bad", text: metaProblem.message }
    : empty.length > 0
      ? { key: "meta", state: "todo", text: `还要填${empty.map((f) => META_LABELS[f]).join("、")}` }
      : input.meta
        ? { key: "meta", state: "ok", text: `短名 ${input.meta.name}` }
        : { key: "meta", state: "todo", text: isPackage ? "文件通过检查后确定" : "填好信息" };

  const versionProblem = first(VERSION_FIELDS);
  const version: Section = versionProblem
    ? { key: "version", state: "bad", text: versionProblem.message }
    : {
        key: "version",
        state: "ok",
        text: input.previous ? `${input.version} 比 ${input.previous} 大` : `版本号 ${input.version}`,
      };

  const sections: Section[] = [{ key: "kind", state: "ok", text: `类型：${kind.label}` }, content, meta, version];
  return { sections, shown, ready: sections.every((s) => s.state === "ok") };
}
