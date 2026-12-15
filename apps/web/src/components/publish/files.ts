import type { PackageFile, TextFile } from "@numen/catalog/rules";

/** 浏览器里选到的一个文件，path 是相对于资源根目录的路径 */
export interface PickedFile {
  path: string;
  file: File;
}

/** 选文件夹时浏览器给的路径带着文件夹本身的名字（mining/SKILL.md），去掉这一层，让 SKILL.md 在根目录 */
export function stripCommonRoot(files: PickedFile[]): PickedFile[] {
  const first = files[0]?.path.split("/")[0];
  if (!first || !files.every((f) => f.path.startsWith(`${first}/`))) return files;
  return files.map((f) => ({ ...f, path: f.path.slice(first.length + 1) }));
}

/** 系统自动生成的隐藏文件（.DS_Store、.git/……）不上传，免得作者因为看不见的文件被拒 */
export const isHidden = (path: string) => path.split("/").some((s) => s.startsWith("."));

/** 从 <input type="file"> 取文件：选文件夹时用相对路径，否则用文件名 */
export function fromInput(list: FileList): PickedFile[] {
  return [...list].map((file) => ({ path: file.webkitRelativePath || file.name, file }));
}

/** 从拖进来的内容取文件，文件夹递归展开 */
export async function fromDrop(items: DataTransferItemList): Promise<PickedFile[]> {
  const entries = [...items].map((i) => i.webkitGetAsEntry()).filter((e): e is FileSystemEntry => e !== null);
  const out: PickedFile[] = [];
  const walk = async (entry: FileSystemEntry, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      out.push({ path: `${prefix}${entry.name}`, file });
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // readEntries 一次最多给 100 个，要一直读到空
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (batch.length === 0) break;
      for (const child of batch) await walk(child, `${prefix}${entry.name}/`);
    }
  };
  for (const entry of entries) await walk(entry, "");
  return out;
}

/** 读出文件内容，交给和服务器同一份的检查（@numen/catalog/rules） */
export const readContents = (files: readonly PickedFile[]): Promise<PackageFile[]> =>
  Promise.all(files.map(async (f) => ({ path: f.path, bytes: new Uint8Array(await f.file.arrayBuffer()) })));

const encoder = new TextEncoder();

/** 和服务器记录文件清单时一样：解码后的文本重新编成 UTF-8，取 SHA-256 */
export async function digestFiles(files: readonly TextFile[]): Promise<{ path: string; sha256: string }[]> {
  return Promise.all(
    files.map(async (f) => {
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(f.text)));
      return { path: f.path, sha256: Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("") };
    }),
  );
}
