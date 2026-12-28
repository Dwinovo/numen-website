import "server-only";
import { compareLoaders } from "@/components/download/loaders";
import type { DownloadData, McTarget } from "@/components/download/types";
import { Markdown } from "@/components/markdown/Markdown";
import { container } from "./container";

/** 本地开发没有 CDN 时，文件由这个接口转发（app/api/mod-releases/files） */
const FALLBACK_FILES = "/api/mod-releases/files";

/**
 * 下载页的数据：全部从发版记录得出。MC 版本和每个 MC 版本有哪些加载器，就是发过的那些，不另外维护列表；
 * 更新日志是发版流程生成的 Markdown，在这里渲染好交给页面（浏览器里不用带 Markdown 解析器）
 */
export async function downloadData(): Promise<DownloadData> {
  const list = await container().releases.list();
  const loaders = new Map<string, Set<string>>();
  for (const r of list) {
    const set = loaders.get(r.mc) ?? new Set();
    for (const f of r.files) set.add(f.loader);
    loaders.set(r.mc, set);
  }
  // list 已经按 MC 版本从新到旧排好，Map 保持插入顺序
  const targets: McTarget[] = [...loaders].map(([mc, set]) => ({ mc, loaders: [...set].sort(compareLoaders) }));
  return {
    targets,
    releases: list.map((r) => ({
      id: r.id,
      mc: r.mc,
      version: r.version,
      channel: r.channel,
      label: r.label,
      publishedAt: r.publishedAt,
      files: r.files.map((f) => ({
        loader: f.loader,
        name: f.name,
        size: f.size,
        sha256: f.sha256,
        url: f.url ?? `${FALLBACK_FILES}/${f.objectKey}`,
      })),
      changelog: <Markdown text={r.changelog} />,
    })),
  };
}
