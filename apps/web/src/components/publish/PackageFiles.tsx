"use client";
import type { PackageKind } from "@numen/catalog/rules";
import { EyeOff, FileText, Folder, FolderOpen, Upload } from "lucide-react";
import { type CSSProperties, useRef, useState } from "react";
import { formatBytes } from "@/components/catalog/format";
import { fromDrop, fromInput } from "./files";
import { ProblemList } from "./parts";
import styles from "./publish.module.css";
import { META_FIELDS, META_LABELS, phrase } from "./sections";
import { buildTree, type FileChange } from "./tree";
import type { Draft } from "./useDraft";

const CHANGE_TAGS: Record<Exclude<FileChange, "unchanged">, { label: string; tone: string }> = {
  added: { label: "新增", tone: "accent" },
  changed: { label: "改动", tone: "warning" },
};

/**
 * 文件包类资源的文件：没选时是拖放区，选好后是目录树（大小、用量、说明文档、和上一版比的改动、有问题的文件）。
 * 限制和说明全按类型的声明显示。
 */
export function PackageFiles({ kind, draft }: { kind: PackageKind; draft: Draft }) {
  const { picked, diff } = draft;
  if (picked.files.length === 0) return <DropZone kind={kind} onPick={draft.pick} />;

  const { limits } = kind;
  const total = picked.files.reduce((n, f) => n + f.file.size, 0);
  const fileProblems = draft.shown.filter((p) => p.field === "files");
  const byFile = new Map(fileProblems.filter((p) => p.key).map((p) => [p.key!, p]));

  return (
    <>
      <div className={styles.tree}>
        <div className={styles.treeHead}>
          <Folder size={16} aria-hidden="true" />
          <strong>
            {picked.files.length} 个文件 · {formatBytes(total)}
          </strong>
          <span className={styles.grow} />
          <span>共 {formatBytes(limits.maxTotalBytes)}</span>
          <span
            className={styles.usage}
            style={{ "--used": `${Math.min(100, (total / limits.maxTotalBytes) * 100)}%` } as CSSProperties}
            aria-hidden="true"
          />
        </div>
        <ul>
          {buildTree(picked.files.map((f) => f.path)).map((row) => {
            const file = picked.files.find((f) => f.path === row.path);
            const problem = byFile.get(row.path);
            const change = diff?.changes.get(row.path);
            const tag = change && change !== "unchanged" ? CHANGE_TAGS[change] : null;
            return (
              <li
                key={row.path}
                className={styles.treeRow}
                style={{ "--depth": row.depth } as CSSProperties}
                title={problem?.message}
              >
                {row.dir ? <FolderOpen aria-hidden="true" /> : <FileText aria-hidden="true" />}
                <span className={styles.treeName}>{row.dir ? `${row.name}/` : row.name}</span>
                {row.path === draft.readmePath && picked.files.length > 1 && (
                  <span className={styles.tag}>说明文档</span>
                )}
                {tag && (
                  <span className={styles.tag} data-tone={tag.tone}>
                    {tag.label}
                  </span>
                )}
                {problem && (
                  <span className={styles.tag} data-tone="danger">
                    不合格
                  </span>
                )}
                {file && <span className={styles.size}>{formatBytes(file.file.size)}</span>}
              </li>
            );
          })}
          {diff?.removed.map((path) => (
            <li key={`removed:${path}`} className={styles.treeRow} data-removed>
              <FileText aria-hidden="true" />
              <span className={styles.treeName}>{path}</span>
              <span className={styles.tag} data-tone="muted">
                删除
              </span>
            </li>
          ))}
        </ul>
      </div>
      <ProblemList items={fileProblems} />
      {picked.ignored > 0 && (
        <p className={styles.note}>
          <EyeOff size={14} aria-hidden="true" />
          已忽略 {picked.ignored} 个隐藏文件（如 .DS_Store）
        </p>
      )}
    </>
  );
}

function DropZone({ kind, onPick }: { kind: PackageKind; onPick: Draft["pick"] }) {
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const { limits } = kind;
  const folder = limits.maxFiles > 1;
  // 不用填、从文件里取的字段，告诉作者取自哪里
  const derived = META_FIELDS.filter((f) => kind.fields[f].use === "derived" && kind.fields[f].fallback).map((f) =>
    phrase(`${META_LABELS[f]}取自`, kind.fields[f].fallback ?? ""),
  );

  return (
    <fieldset
      className={styles.drop}
      data-dragging={dragging || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setDragging(false);
        void onPick(await fromDrop(e.dataTransfer.items));
      }}
    >
      <legend className="vh">文件</legend>
      <span className={styles.dropIcon} aria-hidden="true">
        <Upload size={22} />
      </span>
      <strong>{`把${kind.label}${folder ? "文件夹" : "文件"}拖到这里`}</strong>
      {derived.length > 0 && <p>{derived.join("，")}</p>}
      <span className={styles.buttons}>
        {folder && (
          <button type="button" className="btn btn-sm" onClick={() => folderInput.current?.click()}>
            <Folder size={16} aria-hidden="true" />
            选择文件夹
          </button>
        )}
        <button type="button" className="btn btn-sm" onClick={() => fileInput.current?.click()}>
          <FileText size={16} aria-hidden="true" />
          选择文件
        </button>
      </span>
      <span className={styles.chips}>
        <span>{folder ? `最多 ${limits.maxFiles} 个文件` : "一个文件"}</span>
        <span>{folder ? `共 ${formatBytes(limits.maxTotalBytes)}` : `不超过 ${formatBytes(limits.maxFileBytes)}`}</span>
        <span>{limits.extensions.join(" ")}</span>
      </span>
      <input
        ref={fileInput}
        className="vh"
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        multiple={folder}
        accept={limits.extensions.join(",")}
        onChange={(e) => e.target.files && void onPick(fromInput(e.target.files))}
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
        onChange={(e) => e.target.files && void onPick(fromInput(e.target.files))}
      />
    </fieldset>
  );
}
