"use client";
import {
  checkLinkDraft,
  checkManifest,
  checkPackageDraft,
  checkVersion,
  type License,
  markdownStem,
  nextVersions,
  type PackageFile,
  type Problem,
  problem,
  type ResourceKind,
  type ResourceMeta,
  type TextFile,
  type VersionBump,
} from "@numen/catalog/rules";
import { useEffect, useMemo, useRef, useState } from "react";
import { digestFiles, isHidden, type PickedFile, readContents, stripCommonRoot } from "./files";
import { type MetaField, publishInput, suggestName, summarize } from "./sections";
import { diffFiles, type FileDiff } from "./tree";
import type { Base, OwnSummary } from "./types";

interface Picked {
  suggestedName?: string;
  files: PickedFile[];
  /** 没上传的隐藏文件（.DS_Store、.git/……） */
  ignored: number;
  /** 文件内容；只看路径和大小就不合格时不读，为 null */
  contents: PackageFile[] | null;
  /** 只看路径和大小就能发现的问题 */
  problems: Problem[];
}

const NO_FILES: Picked = { files: [], ignored: 0, contents: null, problems: [] };

/** 文件包和外链两类的检查结果统一成一个形状 */
interface Check {
  problems: Problem[];
  meta: ResourceMeta | null;
  /** 通过通用检查的文件 */
  files: TextFile[];
  /** 详情页当说明文档的那个文件 */
  readmePath: string | null;
}

/**
 * 发布表单的全部状态和由它算出的检查结果。检查用的是 @numen/catalog/rules 里和服务器同一份的函数，
 * 界面只负责显示：每一步的状态、标红的位置、提交前检查、按钮能不能点，都从这里的 summary 来。
 */
export function useDraft({
  kinds,
  licenses,
  own,
  base,
  initialKind,
}: {
  kinds: readonly ResourceKind[];
  licenses: readonly License[];
  /** 作者已有的资源：短名对上了就是发新版本，版本号要比它大 */
  own: readonly OwnSummary[];
  /** 从「我的发布」点进来发新版本时的资源 */
  base: Base | null;
  initialKind: string | undefined;
}) {
  const [kindKey, setKindKey] = useState(base?.kind ?? kinds.find((k) => k.key === initialKind)?.key ?? kinds[0]!.key);
  const kind = kinds.find((k) => k.key === kindKey)!;
  const lockedName = base?.name ?? null;

  const [entered, setEntered] = useState<{ name?: string; title: string; summary: string }>({
    title: base?.latest.title ?? "",
    summary: base?.latest.summary ?? "",
  });
  const [picked, setPicked] = useState<Picked>(NO_FILES);
  const values = useMemo(
    () => ({ ...entered, name: entered.name ?? picked.suggestedName ?? "" }),
    [entered, picked.suggestedName],
  );
  const [links, setLinks] = useState<Record<string, string>>(
    Object.fromEntries((base?.latest.links ?? []).map((l) => [l.platform, l.url])),
  );
  const [typedVersion, setTypedVersion] = useState("1.0.0");
  const [bump, setBump] = useState<VersionBump>("minor");
  const [license, setLicense] = useState(base?.latest.license ?? licenses[0]!.key);
  const [notes, setNotes] = useState("");

  // 连着选两次时只认最后一次
  const pickSeq = useRef(0);
  async function pick(list: PickedFile[]) {
    if (kind.delivery !== "package") return;
    const seq = ++pickSeq.current;
    const single = kind.install.format === "markdown";
    const files = single ? list : stripCommonRoot(list).filter((f) => !isHidden(f.path));
    const { problems } = checkManifest(
      kind,
      files.map((f) => ({ path: f.path, size: f.file.size })),
    );
    // 数量、大小、扩展名已经不对就不读内容，免得把选错的大文件夹读进内存
    const contents = problems.length === 0 ? await readContents(files) : null;
    if (seq !== pickSeq.current) return;
    const next: Picked = { files, ignored: list.length - files.length, contents, problems };
    if (single && !base && contents?.[0]) {
      const taken = new Set(own.filter((r) => r.kind === kind.key).map((r) => r.name));
      next.suggestedName = suggestName(contents[0].path, taken);
    }
    setPicked(next);
  }

  function switchKind(key: string) {
    if (key === kindKey || base) return;
    pickSeq.current++;
    setKindKey(key);
    setPicked(NO_FILES);
    setLinks({});
  }

  const filledLinks = useMemo(
    () =>
      kind.delivery === "link"
        ? kind.platforms.flatMap((p) => (links[p.key]?.trim() ? [{ platform: p.key, url: links[p.key]! }] : []))
        : [],
    [kind, links],
  );

  const input = useMemo(() => publishInput(kind, values, lockedName), [kind, values, lockedName]);

  const check = useMemo((): Check => {
    if (kind.delivery === "link") {
      return { ...checkLinkDraft(kind, { input, links: filledLinks }), files: [], readmePath: null };
    }
    if (picked.files.length === 0) return { problems: [], meta: null, files: [], readmePath: null };
    if (!picked.contents) return { problems: picked.problems, meta: null, files: [], readmePath: null };
    const { meta, ...rest } = checkPackageDraft(kind, { input, files: picked.contents });
    const readmePath = kind.install.format === "markdown" ? rest.files[0]?.path : meta?.readmePath;
    return { ...rest, meta, readmePath: readmePath ?? null };
  }, [kind, input, picked, filledLinks]);

  // 短名对上了作者已有的资源：这次就是它的新版本
  const name = check.meta?.name ?? input.name ?? null;
  const existing = own.find((r) => r.kind === kind.key && r.name === name);
  const previous = base?.latest.version ?? existing?.version ?? null;
  const blocked = base ? base.blocked : existing?.blocked;
  const bumps = previous ? nextVersions(previous) : null;
  const version = bumps ? bumps[bump] : typedVersion.trim();

  const problems = useMemo(() => {
    const versionProblem = checkVersion(version, previous);
    return [
      ...check.problems,
      ...(versionProblem ? [versionProblem] : []),
      ...(blocked ? [problem("version", blocked)] : []),
    ];
  }, [check.problems, version, previous, blocked]);

  const summary = summarize({
    kind,
    values,
    lockedName,
    given: kind.delivery === "package" ? picked.files.length : filledLinks.length,
    problems,
    meta: check.meta,
    version,
    previous,
  });

  // 发新版本时和上一版的文件比较。摘要要异步算，算好之前沿用上一次的结果，打字时标签不闪
  const [diff, setDiff] = useState<FileDiff | null>(null);
  useEffect(() => {
    if (!base || base.latest.files.length === 0 || check.files.length === 0) {
      setDiff(null);
      return;
    }
    let live = true;
    void digestFiles(check.files).then((current) => {
      if (live) setDiff(diffFiles(base.latest.files, current));
    });
    return () => {
      live = false;
    };
  }, [base, check.files]);

  return {
    kind,
    switchKind,
    lockedName,
    values,
    setValue: (field: MetaField, value: string) => setEntered((v) => ({ ...v, [field]: value })),
    picked,
    pick,
    clearFiles: () => {
      pickSeq.current++;
      setPicked(NO_FILES);
    },
    links,
    setLink: (platform: string, url: string) => setLinks((l) => ({ ...l, [platform]: url })),
    filledLinks,
    typedVersion,
    setTypedVersion,
    bump,
    setBump,
    bumps,
    previous,
    version,
    license,
    setLicense,
    notes,
    setNotes,
    input,
    meta: check.meta,
    readmePath: check.readmePath,
    defaultTitle:
      kind.delivery === "package" && kind.install.format === "markdown" && check.readmePath
        ? markdownStem(check.readmePath)
        : "",
    liveFileName: existing?.liveFileName,
    diff,
    ...summary,
  };
}

export type Draft = ReturnType<typeof useDraft>;
