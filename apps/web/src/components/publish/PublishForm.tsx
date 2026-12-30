"use client";
import { LICENSES, RESOURCE_KINDS } from "@numen/composition/content";
import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatBytes, iconOf, resourceHref } from "@/components/catalog/format";
import { Card } from "@/components/ui/blocks";
import { type ApiError, postForm, postJson } from "@/lib/api";
import { LinkFields, MetaFields, VersionFields } from "./Fields";
import { PackageFiles } from "./PackageFiles";
import { KindPicker, Step } from "./parts";
import styles from "./publish.module.css";
import { SidePanel } from "./SidePanel";
import { Submitted } from "./Submitted";
import type { Base, OwnSummary, PublishResult } from "./types";
import { useDraft } from "./useDraft";

interface Props {
  own: OwnSummary[];
  base: Base | null;
  /** 作者的用户名：预览卡片、公开后的地址 */
  username: string;
  /** 这个作者的提交要不要审核 */
  reviewed: boolean;
  /** 服务器渲染时的时间，预览卡片的「刚刚」两边一致 */
  now: string;
  initialKind: string | undefined;
}

/**
 * 发布表单：左边一步一张卡片（类型 → 文件或链接 → 信息 → 版本），右边是预览、提交前检查和提交按钮。
 * 资源类型、许可证是站上的静态配置，浏览器直接引用；检查和服务器跑同一份代码（见 useDraft）。
 * 从「我的发布」点进来时（base），类型和短名锁定，版本号从上一版往上加，文件和上一版比较。
 */
export function PublishForm({ own, base, username, reviewed, now, initialKind }: Props) {
  const kinds = RESOURCE_KINDS.all();
  const draft = useDraft({ kinds, licenses: LICENSES, own, base, initialKind });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<PublishResult | null>(null);
  const { kind, sections } = draft;
  const state = (key: string) => sections.find((s) => s.key === key)?.state ?? "todo";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || !draft.ready) return;
    setPending(true);
    setError(null);
    const common = {
      kind: kind.key,
      ...draft.input,
      license: draft.license,
      version: draft.version,
      notes: draft.notes.trim(),
    };
    let response: Awaited<ReturnType<typeof postJson<PublishResult>>>;
    if (kind.delivery === "package") {
      const form = new FormData();
      for (const [key, value] of Object.entries(common)) form.append(key, value);
      for (const f of draft.picked.files) {
        form.append("files", f.file);
        form.append("paths", f.path);
      }
      response = await postForm<PublishResult>("/api/publishing/packages", form);
    } else {
      response = await postJson<PublishResult>("/api/publishing/links", { ...common, links: draft.filledLinks });
    }
    setPending(false);
    if (response.ok) setResult(response.data);
    else setError(response.error);
  }

  if (result) {
    const contents =
      kind.delivery === "package"
        ? `${draft.picked.files.length} 个文件，${formatBytes(draft.picked.files.reduce((n, f) => n + f.file.size, 0))}`
        : `${draft.filledLinks.length} 个下载链接`;
    return (
      <Submitted
        result={result}
        kind={kind}
        title={draft.meta?.title ?? result.name}
        version={draft.version}
        contents={contents}
        username={username}
      />
    );
  }

  let n = 0;
  return (
    <form className={styles.layout} onSubmit={submit} noValidate>
      <div className={styles.main}>
        {base ? (
          <LockedResource base={base} username={username} />
        ) : (
          <Step n={++n} state="ok" title="发布什么">
            <KindPicker kinds={kinds} value={kind.key} onChange={draft.switchKind} />
          </Step>
        )}
        {kind.delivery === "package" ? (
          <Step
            n={++n}
            state={state("content")}
            title="文件"
            description={diffSummary(draft)}
            action={
              draft.picked.files.length > 0 && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={draft.clearFiles}>
                  <RotateCcw size={14} aria-hidden="true" />
                  重新选择
                </button>
              )
            }
          >
            <PackageFiles kind={kind} draft={draft} />
          </Step>
        ) : (
          <Step n={++n} state={state("content")} title="下载链接" description="至少一个，站上不托管文件">
            <LinkFields kind={kind} draft={draft} />
          </Step>
        )}
        <Step n={++n} state={state("meta")} title="信息">
          <MetaFields draft={draft} />
          {kind.delivery === "package" && (
            <p className={styles.install}>
              {kind.label}短名在全站同类资源中唯一，首次提交审核时占用，公开后保留。
              {kind.install.format === "markdown" && "下载保留原名。只改显示名不会改变本地人设名。"}
              {kind.install.format === "zip" && draft.meta && (
                <span>
                  安装位置{" "}
                  <code>
                    {kind.install.directory}
                    {kind.install.archiveRoot(draft.meta.name)}
                  </code>
                </span>
              )}
              {kind.install.format === "markdown" && draft.readmePath && (
                <span>
                  安装位置{" "}
                  <code>
                    {kind.install.directory}
                    {draft.readmePath}
                  </code>
                </span>
              )}
            </p>
          )}
          {draft.liveFileName && draft.readmePath && draft.liveFileName !== draft.readmePath && (
            <p role="status" className={styles.rename}>
              人设文件名将从「{draft.liveFileName}」变为「{draft.readmePath}
              」。玩家安装新版会新增一个人设，旧文件和同伴绑定不会自动迁移。要沿用原名，请重新选择名为「
              {draft.liveFileName}」的文件。
            </p>
          )}
        </Step>
        <Step n={++n} state={state("version")} title="版本">
          <VersionFields draft={draft} licenses={LICENSES} />
        </Step>
      </div>
      <SidePanel
        draft={draft}
        base={base}
        username={username}
        now={new Date(now)}
        reviewed={reviewed}
        pending={pending}
        error={error}
      />
    </form>
  );
}

/** 发新版本时顶上锁定的资源：图标、名字、类型和短名、线上的版本 */
function LockedResource({ base, username }: { base: Base; username: string }) {
  const kind = RESOURCE_KINDS.get(base.kind);
  const icon = iconOf(base.latest.title, base.name);
  return (
    <Card>
      <div className={styles.locked}>
        <span className={styles.lockedIcon} style={{ background: icon.color }} aria-hidden="true">
          {icon.letter}
        </span>
        <div>
          <strong>{base.latest.title}</strong>
          <small>
            {kind.label} · <code>{base.name}</code> · {base.liveVersion ? `线上是 ${base.liveVersion}` : "还没有公开过"}
          </small>
        </div>
        {base.liveVersion && (
          <Link className={styles.more} href={resourceHref(kind.pathSegment, username, base.name)}>
            看线上页面
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
    </Card>
  );
}

/** 文件卡片标题下的一句：和上一版比改了什么 */
function diffSummary({ diff, previous }: { diff: ReturnType<typeof useDraft>["diff"]; previous: string | null }) {
  if (!diff || !previous) return undefined;
  const count = (c: string) => [...diff.changes.values()].filter((v) => v === c).length;
  const parts = [
    ["改了", count("changed")],
    ["加了", count("added")],
    ["删了", diff.removed.length],
  ] as const;
  const text = parts
    .filter(([, n]) => n > 0)
    .map(([verb, n]) => `${verb} ${n} 个`)
    .join("，");
  return `和 ${previous} 比：${text || "没有变化"}`;
}
