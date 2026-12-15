/** 发布页文件列表的两件纯计算：把路径排成目录树、和上一版的文件清单比较。 */

export interface TreeRow {
  /** 文件是完整路径；目录是它的路径加 / */
  path: string;
  name: string;
  depth: number;
  dir: boolean;
}

interface Node {
  dirs: Map<string, Node>;
  files: string[];
}

/** 和文件管理器一样：每一层目录在前、文件在后，各自按名字排 */
export function buildTree(paths: readonly string[]): TreeRow[] {
  const root: Node = { dirs: new Map(), files: [] };
  for (const path of paths) {
    const parts = path.split("/");
    let node = root;
    for (const part of parts.slice(0, -1)) {
      let next = node.dirs.get(part);
      if (!next) {
        next = { dirs: new Map(), files: [] };
        node.dirs.set(part, next);
      }
      node = next;
    }
    node.files.push(path);
  }
  const rows: TreeRow[] = [];
  const byName = (a: string, b: string) => a.localeCompare(b, "en");
  const walk = (node: Node, prefix: string, depth: number) => {
    for (const name of [...node.dirs.keys()].sort(byName)) {
      rows.push({ path: `${prefix}${name}/`, name, depth, dir: true });
      walk(node.dirs.get(name)!, `${prefix}${name}/`, depth + 1);
    }
    for (const path of [...node.files].sort(byName)) {
      rows.push({ path, name: path.slice(prefix.length), depth, dir: false });
    }
  };
  walk(root, "", 0);
  return rows;
}

export type FileChange = "added" | "changed" | "unchanged";

export interface FileDiff {
  /** 这次的每个文件和上一版比 */
  changes: Map<string, FileChange>;
  /** 上一版有、这次没有的 */
  removed: string[];
}

/** 按路径和内容摘要比较 */
export function diffFiles(
  previous: readonly { path: string; sha256: string }[],
  current: readonly { path: string; sha256: string }[],
): FileDiff {
  const before = new Map(previous.map((f) => [f.path, f.sha256]));
  const now = new Set(current.map((f) => f.path));
  const changes = new Map<string, FileChange>(
    current.map((f) => {
      const old = before.get(f.path);
      return [f.path, old === undefined ? "added" : old === f.sha256 ? "unchanged" : "changed"];
    }),
  );
  return { changes, removed: previous.map((f) => f.path).filter((p) => !now.has(p)) };
}
