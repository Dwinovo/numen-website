"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { openAuth } from "@/components/auth/auth-dialog";
import { Markdown } from "@/components/markdown/Markdown";
import { useViewer } from "@/lib/viewer";
import styles from "./catalog.module.css";
import { formatBytes } from "./format";

interface FileEntry {
  path: string;
  size: number;
}

interface BrowserProps {
  versionId: string;
  files: readonly FileEntry[];
  initialPath: string | null;
  initialContent: string | null;
  /** 审核页在服务端检查权限后提供全部文件，包括未公开的待审版本。 */
  preloaded?: Readonly<Record<string, string>>;
}

interface Folder {
  name: string;
  /** 从根开始的完整路径，作 key 和展开状态用 */
  path: string;
  folders: Folder[];
  files: FileEntry[];
}

function buildTree(files: readonly FileEntry[]): Folder {
  const root: Folder = { name: "", path: "", folders: [], files: [] };
  for (const file of files) {
    const parts = file.path.split("/");
    let dir = root;
    for (const part of parts.slice(0, -1)) {
      const path = dir.path ? `${dir.path}/${part}` : part;
      let next = dir.folders.find((f) => f.path === path);
      if (!next) {
        next = { name: part, path, folders: [], files: [] };
        dir.folders.push(next);
      }
      dir = next;
    }
    dir.files.push(file);
  }
  return root;
}

const countFiles = (f: Folder): number => f.files.length + f.folders.reduce((n, c) => n + countFiles(c), 0);
const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

type View = { status: "ready"; content: string } | { status: "loading" } | { status: "error" };

/** 公开页只拿清单。登录状态变化时卸载预览，清除上一位用户的本地缓存。 */
export function FileBrowser(props: BrowserProps) {
  const viewer = useViewer();
  return <Browser key={`${props.versionId}:${viewer?.username}`} {...props} allowed={!!props.preloaded || !!viewer} />;
}

function Browser({
  allowed,
  versionId,
  files,
  initialPath,
  initialContent,
  preloaded,
}: BrowserProps & { allowed: boolean }) {
  const [tree] = useState(() => buildTree(files));
  const [selected, setSelected] = useState<string | null>(initialPath);
  const [cache, setCache] = useState<Record<string, View>>(() => {
    const init: Record<string, View> = {};
    for (const [path, content] of Object.entries(preloaded ?? {})) init[path] = { status: "ready", content };
    if (initialPath && initialContent !== null) init[initialPath] = { status: "ready", content: initialContent };
    return init;
  });
  // 文件少的文件夹默认展开，多的（比如几十篇参考资料）先收起
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    const walk = (f: Folder) => {
      for (const c of f.folders) {
        init[c.path] = countFiles(c) <= 8;
        walk(c);
      }
    };
    walk(tree);
    return init;
  });
  const viewerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (path: string) => {
      setCache((c) => ({ ...c, [path]: { status: "loading" } }));
      try {
        const res = await fetch(`/api/catalog/versions/${versionId}/file?path=${encodeURIComponent(path)}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { content: string };
        setCache((c) => ({ ...c, [path]: { status: "ready", content: data.content } }));
      } catch {
        setCache((c) => ({ ...c, [path]: { status: "error" } }));
      }
    },
    [versionId],
  );

  useEffect(() => {
    if (allowed && initialPath && initialContent === null && !preloaded) void load(initialPath);
  }, [allowed, initialPath, initialContent, preloaded, load]);

  const select = (path: string) => {
    setSelected(path);
    const view = cache[path];
    if (allowed && (!view || view.status === "error")) void load(path);
    // 窄屏上预览在文件列表下面；宽屏上前一个文件很长、已经往下翻过时，新文件要从头看。两种情况都滚到预览顶部
    const viewer = viewerRef.current;
    if (viewer && (window.matchMedia("(max-width: 900px)").matches || viewer.getBoundingClientRect().top < 0)) {
      viewer.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderFolder = (folder: Folder, depth: number) => (
    <ul className={styles.treeList}>
      {folder.folders.map((f) => (
        <li key={f.path}>
          <button
            type="button"
            className={styles.treeDir}
            style={{ paddingLeft: 10 + depth * 14 }}
            aria-expanded={open[f.path] ?? false}
            onClick={() => setOpen((o) => ({ ...o, [f.path]: !o[f.path] }))}
          >
            <span className={styles.caret} aria-hidden="true" />
            {f.name}/<span className={styles.treeMeta}>{countFiles(f)}</span>
          </button>
          {open[f.path] && renderFolder(f, depth + 1)}
        </li>
      ))}
      {folder.files.map((file) => (
        <li key={file.path}>
          <button
            type="button"
            className={styles.treeFile}
            style={{ paddingLeft: 24 + depth * 14 }}
            aria-current={file.path === selected ? "true" : undefined}
            onClick={() => select(file.path)}
          >
            <span className={styles.treeName}>{baseName(file.path)}</span>
            <span className={styles.treeMeta}>{formatBytes(file.size)}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  const view = selected ? cache[selected] : undefined;
  return (
    <div className={styles.browser}>
      <nav className={styles.tree} aria-label="文件列表">
        {renderFolder(tree, 0)}
      </nav>
      <div className={styles.viewer} ref={viewerRef} aria-live="polite">
        {selected ? (
          <>
            <div className={styles.viewerHead}>
              <code>{selected}</code>
            </div>
            <div className={styles.viewerBody}>
              {!allowed ? (
                <p className={styles.viewerNote}>
                  登录后可以查看完整文件。{" "}
                  <button type="button" className={styles.retry} onClick={() => openAuth()}>
                    登录社区站
                  </button>
                </p>
              ) : !view || view.status === "loading" ? (
                <p className={styles.viewerNote}>正在加载……</p>
              ) : view.status === "error" ? (
                <p className={styles.viewerNote}>
                  没加载出来。
                  <button type="button" className={styles.retry} onClick={() => void load(selected)}>
                    再试一次
                  </button>
                </p>
              ) : selected.toLowerCase().endsWith(".md") ? (
                <Markdown text={view.content} />
              ) : (
                <pre className={styles.code}>{view.content}</pre>
              )}
            </div>
          </>
        ) : (
          <p className={styles.viewerNote}>点左边的文件查看内容。</p>
        )}
      </div>
    </div>
  );
}
