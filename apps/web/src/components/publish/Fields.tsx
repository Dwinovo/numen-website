"use client";
import { type License, type LinkKind, SUMMARY_MAX, TITLE_MAX, type VersionBump } from "@numen/catalog/rules";
import { FieldRow } from "@/components/ui/blocks";
import { ProblemList, Under } from "./parts";
import styles from "./publish.module.css";
import { META_FIELDS, META_LABELS, type MetaField, phrase } from "./sections";
import type { Draft } from "./useDraft";

/** 外链类资源：每个平台一行，填错的就地标红 */
export function LinkFields({ kind, draft }: { kind: LinkKind; draft: Draft }) {
  const problems = draft.shown.filter((p) => p.field === "links");
  // 一个都没填时「至少要有一个」只算没做完，不标红
  const loose = draft.filledLinks.length > 0 ? problems.filter((p) => !p.key) : [];
  return (
    <>
      {kind.platforms.map((p) => {
        const id = `publish-link-${p.key}`;
        const problem = problems.find((x) => x.key === p.key);
        return (
          <FieldRow key={p.key} label={p.label} hint={p.hosts[0]} htmlFor={id}>
            <input
              id={id}
              type="url"
              inputMode="url"
              placeholder={`https://${p.hosts[0]}/…`}
              value={draft.links[p.key] ?? ""}
              aria-invalid={problem ? true : undefined}
              onChange={(e) => draft.setLink(p.key, e.target.value)}
            />
            <Under problem={problem} />
          </FieldRow>
        );
      })}
      <ProblemList items={loose} />
    </>
  );
}

const HINTS: Record<MetaField, string> = {
  name: "网址里用的名字",
  title: "列表和详情页上的名字",
  summary: "一句话说清楚它是做什么的",
};
const MAX: Partial<Record<MetaField, number>> = { title: TITLE_MAX, summary: SUMMARY_MAX };

/**
 * 短名、显示名、简介：按类型的声明决定必填、选填还是从文件里取。
 * 选填的空着时，占位文字就是实际会用的值（从文件里取出来的），预览里也是它。
 */
export function MetaFields({ draft }: { draft: Draft }) {
  const { kind, values, meta, lockedName } = draft;
  return (
    <>
      {META_FIELDS.map((field) => {
        const rule = kind.fields[field];
        const id = `publish-${field}`;
        const problem = draft.shown.find((p) => p.field === field);
        const locked = field === "name" ? lockedName : null;
        if (rule.use === "derived" || locked) {
          return (
            <FieldRow key={field} label={META_LABELS[field]} hint={HINTS[field]} htmlFor={id}>
              <output id={id} className={styles.derived}>
                {locked || meta?.[field] ? (
                  <code>{locked ?? meta?.[field]}</code>
                ) : (
                  <span className={styles.placeholder}>选好文件后自动填</span>
                )}
                <small>{locked ? "发新版本时不能改" : phrase("取自", rule.fallback ?? "文件")}</small>
              </output>
              <Under problem={problem} />
            </FieldRow>
          );
        }
        const value = values[field];
        const max = MAX[field];
        const fallback = rule.use === "optional" && rule.fallback ? phrase("不填就用", rule.fallback) : undefined;
        const props = {
          id,
          value,
          maxLength: max ?? 64,
          // 空着时显示实际会用的值
          placeholder: meta?.[field] ?? (field === "title" ? draft.defaultTitle : ""),
          "aria-invalid": problem ? true : undefined,
          required: rule.use === "required",
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            draft.setValue(field, e.target.value),
        };
        return (
          <FieldRow
            key={field}
            label={META_LABELS[field]}
            hint={HINTS[field]}
            required={rule.use === "required"}
            htmlFor={id}
          >
            {field === "summary" ? (
              <textarea rows={3} {...props} />
            ) : (
              <input autoCapitalize="off" spellCheck={field !== "name"} {...props} />
            )}
            <Under problem={problem} hint={fallback} {...(max ? { count: `${value.trim().length} / ${max}` } : {})} />
          </FieldRow>
        );
      })}
    </>
  );
}

const BUMPS: readonly { key: VersionBump; label: string }[] = [
  { key: "patch", label: "修个小问题" },
  { key: "minor", label: "加了新内容" },
  { key: "major", label: "大改，用法变了" },
];

/** 版本号（有上一版时给出三个候选）、许可证（下面一句大白话）、更新说明 */
export function VersionFields({ draft, licenses }: { draft: Draft; licenses: readonly License[] }) {
  const versionProblem = draft.shown.find((p) => p.field === "version");
  const license = licenses.find((l) => l.key === draft.license);
  return (
    <>
      <FieldRow
        label="版本号"
        hint={draft.previous ? `上一版 ${draft.previous}` : "主.次.修订"}
        htmlFor="publish-version"
      >
        {draft.bumps ? (
          <fieldset className={styles.choices} data-layout="bumps">
            <legend className="vh">版本号</legend>
            {BUMPS.map((b, i) => (
              <label key={b.key} className={styles.bump}>
                <input
                  // 左边的「版本号」点上去落在第一个选项上
                  id={i === 0 ? "publish-version" : undefined}
                  className="vh"
                  type="radio"
                  name="publish-bump"
                  value={b.key}
                  checked={draft.bump === b.key}
                  onChange={() => draft.setBump(b.key)}
                />
                <b>{draft.bumps?.[b.key]}</b>
                <span>{b.label}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          <input
            id="publish-version"
            value={draft.typedVersion}
            maxLength={32}
            inputMode="decimal"
            aria-invalid={versionProblem ? true : undefined}
            onChange={(e) => draft.setTypedVersion(e.target.value)}
          />
        )}
        <Under problem={versionProblem} />
      </FieldRow>
      <FieldRow label="许可证" hint="别人可以怎么用" htmlFor="publish-license">
        <select id="publish-license" value={draft.license} onChange={(e) => draft.setLicense(e.target.value)}>
          {licenses.map((l) => (
            <option key={l.key} value={l.key}>
              {l.label}
            </option>
          ))}
        </select>
        <Under hint={license?.summary} />
      </FieldRow>
      <FieldRow
        label="更新说明"
        hint={draft.previous ? "会显示在版本列表里" : "第一个版本可以不写"}
        htmlFor="publish-notes"
      >
        <textarea
          id="publish-notes"
          rows={draft.previous ? 5 : 3}
          maxLength={4000}
          placeholder={draft.previous ? "这次改了什么，比如：新增……；修复……" : "这个版本有什么变化"}
          value={draft.notes}
          onChange={(e) => draft.setNotes(e.target.value)}
        />
      </FieldRow>
    </>
  );
}
