"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import formStyles from "@/components/forms/forms.module.css";
import { type ApiError, postForm, postJson } from "@/lib/api";
import { fromDrop, fromInput, isHidden, type PickedFile, stripCommonRoot } from "./files";
import styles from "./publish.module.css";
import type { FormKind, Option, PublishResult } from "./types";

interface Props {
  kinds: FormKind[];
  /** 每种类型可用的标签 */
  tags: Record<string, Option[]>;
  licenses: Option[];
  maxTags: number;
  /** 作者的用户名，公开后拼详情页地址 */
  username: string;
  /** 发新版本时从「我的发布」带过来 */
  initial: { kind?: string | undefined; name?: string | undefined };
}

type Meta = { name: string; title: string; summary: string };
type LinkInput = { platform: string; url: string };

const META_LABELS: Record<keyof Meta, string> = { name: "短名", title: "显示名", summary: "简介" };
const META_HINTS: Record<keyof Meta, string> = {
  name: "网址里用的名字：小写字母、数字、- 和 _，2–64 位",
  title: "列表和详情页上显示的名字",
  summary: "一句话说清楚它是做什么的",
};

const kb = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.ceil(bytes / 1024))}KB`;

/** 上传前在浏览器里先按类型声明的限制查一遍，明显不行的不用等服务器 */
function localProblems(kind: Extract<FormKind, { delivery: "package" }>, files: PickedFile[]): string[] {
  const { limits } = kind;
  const problems: string[] = [];
  if (files.length > limits.maxFiles) problems.push(`最多 ${limits.maxFiles} 个文件，现在有 ${files.length} 个`);
  const total = files.reduce((n, f) => n + f.file.size, 0);
  if (total > limits.maxTotalBytes) problems.push(`总大小不能超过 ${kb(limits.maxTotalBytes)}，现在是 ${kb(total)}`);
  for (const f of files) {
    const ext = f.path.includes(".") ? f.path.slice(f.path.lastIndexOf(".")).toLowerCase() : "";
    if (!limits.extensions.includes(ext)) problems.push(`${f.path}：只允许 ${limits.extensions.join(" ")} 文件`);
    else if (f.file.size > limits.maxFileBytes) problems.push(`${f.path}：单个文件不能超过 ${kb(limits.maxFileBytes)}`);
  }
  return problems;
}

/**
 * 发布表单：选类型 → 上传文件（文件包类）或填链接（外链类）→ 填信息 → 提交。
 * 哪些字段要填、文件有什么限制、有哪些平台，全都按类型的声明来，不认具体类型。
 */
export function PublishForm({ kinds, tags, licenses, maxTags, username, initial }: Props) {
  const [kindKey, setKindKey] = useState(kinds.find((k) => k.key === initial.kind)?.key ?? kinds[0]!.key);
  const kind = kinds.find((k) => k.key === kindKey)!;
  const [meta, setMeta] = useState<Meta>({ name: initial.name ?? "", title: "", summary: "" });
  const [license, setLicense] = useState(licenses[0]?.key ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [version, setVersion] = useState("1.0.0");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [ignored, setIgnored] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [links, setLinks] = useState<LinkInput[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<PublishResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const kindTags = tags[kind.key] ?? [];
  const problems = kind.delivery === "package" ? localProblems(kind, files) : [];
  const ready =
    (kind.delivery === "package" ? files.length > 0 : links.some((l) => l.url.trim() !== "")) &&
    problems.length === 0 &&
    (Object.keys(META_LABELS) as (keyof Meta)[]).every((k) => kind.fields[k].use !== "required" || meta[k].trim());

  function switchKind(key: string) {
    if (key === kindKey) return;
    setKindKey(key);
    setFiles([]);
    setIgnored(0);
    setPicked([]);
    setLinks([]);
    setError(null);
  }

  function accept(list: PickedFile[]) {
    const all = stripCommonRoot(list);
    const visible = all.filter((f) => !isHidden(f.path));
    setFiles(visible);
    setIgnored(all.length - visible.length);
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || !ready) return;
    setPending(true);
    setError(null);
    const common = {
      kind: kind.key,
      ...Object.fromEntries(
        (Object.keys(META_LABELS) as (keyof Meta)[])
          .filter((k) => kind.fields[k].use !== "derived" && meta[k].trim())
          .map((k) => [k, meta[k].trim()]),
      ),
      license,
      tags: picked,
      version: version.trim(),
      notes: notes.trim(),
    };
    let response: Awaited<ReturnType<typeof postJson<PublishResult>>>;
    if (kind.delivery === "package") {
      const form = new FormData();
      for (const [key, value] of Object.entries(common)) {
        for (const v of Array.isArray(value) ? value : [value]) form.append(key, String(v));
      }
      for (const f of files) {
        form.append("files", f.file);
        form.append("paths", f.path);
      }
      response = await postForm<PublishResult>("/api/publishing/packages", form);
    } else {
      response = await postJson<PublishResult>("/api/publishing/links", {
        ...common,
        links: links.filter((l) => l.url.trim() !== ""),
      });
    }
    setPending(false);
    if (response.ok) setResult(response.data);
    else setError(response.error);
  }

  if (result) {
    const href = `/${kind.pathSegment}/${encodeURIComponent(username)}/${encodeURIComponent(result.name)}`;
    return (
      <div className="gate" role="status">
        <h2 className={styles.doneTitle}>{result.status === "published" ? "已公开" : "已提交，等待审核"}</h2>
        <p>
          {result.status === "published"
            ? `${kind.label}「${result.name}」${version} 已经公开了。`
            : `${kind.label}「${result.name}」${version} 进入审核，通过后就会出现在列表里。审核结果在「我的发布」里看。`}
        </p>
        <div className={formStyles.row}>
          {result.status === "published" ? (
            <Link className="btn btn-primary btn-sm" href={href}>
              去看看
            </Link>
          ) : (
            <Link className="btn btn-primary btn-sm" href="/me/resources">
              我的发布
            </Link>
          )}
          <button type="button" className="btn btn-sm" onClick={() => window.location.assign("/publish")}>
            再发布一个
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className={`form ${styles.form}`} onSubmit={submit} noValidate>
      <div className="seg" role="tablist" aria-label="资源类型">
        {kinds.map((k) => (
          <button
            key={k.key}
            type="button"
            role="tab"
            aria-selected={k.key === kind.key}
            onClick={() => switchKind(k.key)}
          >
            {k.label}
          </button>
        ))}
      </div>
      <p className={styles.kindDesc}>{kind.description}</p>

      {kind.delivery === "package" ? (
        <section className={styles.section} aria-label="文件">
          <fieldset
            className={`dropzone ${styles.dropzone}${dragging ? " drag" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setDragging(false);
              accept(await fromDrop(e.dataTransfer.items));
            }}
          >
            <legend className="vh">文件</legend>
            <strong>{kind.limits.maxFiles > 1 ? "把文件夹拖到这里" : "把文件拖到这里"}</strong>
            <p>
              {kind.limits.maxFiles > 1
                ? `最多 ${kind.limits.maxFiles} 个文件，共 ${kb(kind.limits.maxTotalBytes)}；`
                : `一个文件，不超过 ${kb(kind.limits.maxFileBytes)}；`}
              只能是 {kind.limits.extensions.join(" ")} 文本文件。
              {kind.fields.name.use === "derived" && kind.fields.name.hint ? `短名${kind.fields.name.hint}。` : ""}
            </p>
            <span className={formStyles.row}>
              {kind.limits.maxFiles > 1 && (
                <button type="button" className="btn btn-sm" onClick={() => folderInput.current?.click()}>
                  选择文件夹
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={() => fileInput.current?.click()}>
                选择文件
              </button>
            </span>
            <input
              ref={fileInput}
              className="vh"
              type="file"
              tabIndex={-1}
              aria-hidden="true"
              multiple={kind.limits.maxFiles > 1}
              accept={kind.limits.extensions.join(",")}
              onChange={(e) => e.target.files && accept(fromInput(e.target.files))}
            />
            <input
              // 选文件夹：React 不认识 webkitdirectory 属性，直接设在元素上
              ref={(el) => {
                folderInput.current = el;
                el?.setAttribute("webkitdirectory", "");
              }}
              className="vh"
              type="file"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => e.target.files && accept(fromInput(e.target.files))}
            />
          </fieldset>
          {files.length > 0 && (
            <ul className={styles.fileList} aria-label="已选的文件">
              {files.map((f) => (
                <li key={f.path}>
                  <code>{f.path}</code>
                  <span>{kb(f.file.size)}</span>
                </li>
              ))}
            </ul>
          )}
          {ignored > 0 && <p className={styles.note}>已忽略 {ignored} 个隐藏文件（如 .DS_Store）。</p>}
          {problems.length > 0 && <Problems items={problems} />}
        </section>
      ) : (
        <section className={styles.section} aria-label="链接">
          <h2 className={styles.sectionTitle}>下载链接</h2>
          <p className={styles.note}>站上不托管文件，玩家点链接去原发布页下载。</p>
          {kind.platforms.map((p) => {
            const value = links.find((l) => l.platform === p.key)?.url ?? "";
            return (
              <label key={p.key} className="field">
                {p.label}
                <input
                  type="url"
                  inputMode="url"
                  placeholder={`https://${p.hosts[0]}/…`}
                  value={value}
                  onChange={(e) =>
                    setLinks((ls) => [
                      ...ls.filter((l) => l.platform !== p.key),
                      { platform: p.key, url: e.target.value },
                    ])
                  }
                />
              </label>
            );
          })}
        </section>
      )}

      <section className={styles.section} aria-label="信息">
        {(Object.keys(META_LABELS) as (keyof Meta)[])
          .filter((k) => kind.fields[k].use !== "derived")
          .map((k) => {
            const rule = kind.fields[k];
            const id = `publish-${k}`;
            return (
              <label key={k} className="field" htmlFor={id}>
                <span>
                  {META_LABELS[k]}
                  {rule.use === "required" ? "" : "（选填）"}
                </span>
                {k === "summary" ? (
                  <textarea
                    id={id}
                    rows={2}
                    maxLength={200}
                    value={meta[k]}
                    onChange={(e) => setMeta({ ...meta, [k]: e.target.value })}
                  />
                ) : (
                  <input
                    id={id}
                    value={meta[k]}
                    maxLength={k === "name" ? 64 : 40}
                    autoCapitalize="off"
                    spellCheck={k !== "name"}
                    onChange={(e) => setMeta({ ...meta, [k]: e.target.value })}
                  />
                )}
                <span className="hint">{rule.hint ?? META_HINTS[k]}</span>
              </label>
            );
          })}

        <div className={styles.pair}>
          <label className="field">
            版本号
            <input value={version} maxLength={32} onChange={(e) => setVersion(e.target.value)} />
            <span className="hint">主.次.修订，要比已有的版本大</span>
          </label>
          <label className="field">
            许可证
            <select className={styles.select} value={license} onChange={(e) => setLicense(e.target.value)}>
              {licenses.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </select>
            <span className="hint">别人可以怎么使用你的内容</span>
          </label>
        </div>

        {kindTags.length > 0 && (
          <fieldset className={styles.tags}>
            <legend>
              标签<span className="hint">（最多 {maxTags} 个）</span>
            </legend>
            <div className="chips">
              {kindTags.map((t) => {
                const on = picked.includes(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    className={`chip${on ? " on" : ""}`}
                    aria-pressed={on}
                    disabled={!on && picked.length >= maxTags}
                    onClick={() => setPicked(on ? picked.filter((x) => x !== t.key) : [...picked, t.key])}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <label className="field">
          <span>更新说明（选填）</span>
          <textarea rows={3} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <span className="hint">这个版本有什么变化，第一个版本可以不写</span>
        </label>
      </section>

      {error && (
        <div role="alert">
          <p className="err">{error.message}</p>
          {error.problems && error.problems.length > 1 && <Problems items={error.problems} />}
        </div>
      )}

      <div className={formStyles.row}>
        <button className="btn btn-primary" type="submit" disabled={pending || !ready}>
          {pending ? "提交中…" : "提交审核"}
        </button>
        <span className={styles.note}>提交后由审核员检查，通常一两天内有结果。</span>
      </div>
    </form>
  );
}

function Problems({ items }: { items: string[] }) {
  return (
    <ul className="checks">
      {items.map((p) => (
        <li key={p}>
          <span className="bad" aria-hidden="true">
            ✕
          </span>
          {p}
        </li>
      ))}
    </ul>
  );
}
