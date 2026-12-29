import type { ReleaseChannel, ReleaseView } from "@numen/releases";
import type { ReactNode } from "react";

/**
 * 下载页要的数据，全部从发版记录（releases 模块）得出：有哪些 MC 版本、每个 MC 版本有哪些加载器、
 * 每次发版的文件和更新日志，以及实时构建。一次发版 = 一个 MC 版本上一个版本号的一个正式渠道，每个加载器一个 jar
 * （同一个版本号可以在 alpha、beta、release 各发一次，下载页先选版本号、再在它发过的几个渠道里挑）；
 * 实时构建是一个 MC 版本上的一个提交，单独列一块，不算「最新版本」（ADR releases 0004）。
 */

export type Channel = ReleaseChannel;

export interface ModFile {
  loader: string;
  /** 文件名，带渠道（Release 不带），如 numen-neoforge-1.21.1-0.1.8-beta.jar */
  name: string;
  size: number;
  /** 网站收到文件后自己算的，不是上传方报的 */
  sha256: string;
  /** 下载地址：线上是 CDN（版本号在路径里，内容不变，永久缓存），本地开发由应用转发 */
  url: string;
}

export interface ModRelease extends Pick<ReleaseView, "id" | "mc" | "version" | "label" | "publishedAt"> {
  channel: Channel;
  files: readonly ModFile[];
  /** 更新日志，在服务端渲染好的 Markdown */
  changelog: ReactNode;
}

/** 一个 MC 版本和它有哪些加载器（MC 版本新的在前） */
export interface McTarget {
  mc: string;
  loaders: readonly string[];
}

/** 一次实时构建：模组仓库一次提交自动打的包 */
export interface ModBuild extends Pick<ReleaseView, "id" | "mc" | "label" | "commit" | "publishedAt"> {
  files: readonly ModFile[];
  /** 提交标题，纯文本 */
  message: string;
}

export interface DownloadData {
  targets: readonly McTarget[];
  /** MC 版本、版本号从新到旧，同一版本号稳定的渠道在前 */
  releases: readonly ModRelease[];
  /** 新登记的在前 */
  builds: readonly ModBuild[];
  /** 每个 MC 版本只留最近几次实时构建 */
  buildsKept: number;
  /** 页面生成的时间：实时构建显示「3 小时前」按它算，服务端和浏览器算出来一样 */
  now: Date;
}
