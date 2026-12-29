import "server-only";
import { BUILDS_KEPT, isBuildChannel, type ReleaseView } from "@numen/releases";
import { compareLoaders } from "@/components/download/loaders";
import type { DownloadData, McTarget, ModBuild, ModFile, ModRelease } from "@/components/download/types";
import { Markdown } from "@/components/markdown/Markdown";
import { container } from "./container";

/** 下载都经过这个接口计数，再跳到 CDN 上的文件（app/api/mod-releases/files） */
const DOWNLOADS = "/api/mod-releases/files";

/** 一次发版的文件，按加载器的先后排（实时构建一行里并排几个加载器的下载，次序和下拉里一样） */
const filesOf = (r: ReleaseView): ModFile[] =>
  r.files
    .map((f) => ({
      loader: f.loader,
      name: f.name,
      size: f.size,
      sha256: f.sha256,
      url: `${DOWNLOADS}/${f.objectKey}`,
    }))
    .sort((a, b) => compareLoaders(a.loader, b.loader));

/**
 * 下载页的数据：全部从发版记录得出。MC 版本和每个 MC 版本有哪些加载器，就是发过的那些（含实时构建），不另外维护列表；
 * 正式版的更新日志是发版流程生成的 Markdown，在这里渲染好交给页面（浏览器里不用带 Markdown 解析器）；
 * 实时构建的说明是提交标题，按纯文本显示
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
  const releases: ModRelease[] = [];
  const builds: ModBuild[] = [];
  for (const r of list) {
    const { channel } = r;
    if (isBuildChannel(channel)) {
      builds.push({
        id: r.id,
        mc: r.mc,
        label: r.label,
        commit: r.commit,
        publishedAt: r.publishedAt,
        files: filesOf(r),
        message: r.changelog,
      });
    } else {
      releases.push({
        id: r.id,
        mc: r.mc,
        version: r.version,
        channel,
        label: r.label,
        publishedAt: r.publishedAt,
        files: filesOf(r),
        changelog: <Markdown text={r.changelog} />,
      });
    }
  }
  builds.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return { targets, releases, builds, buildsKept: BUILDS_KEPT, now: new Date() };
}
