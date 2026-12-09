/**
 * 下载页要的数据：模组在每个 MC 版本、每个加载器上的发布版本和开发构建。
 * 和模组仓库的发版流程对齐：一条分支一个 MC 版本，一次发版每个加载器一个 jar，渠道 alpha / beta / release；
 * 开发构建是版本分支上每次推送出的包。
 */

export type Loader = "fabric" | "neoforge" | "forge";

/** 发布渠道；dev 是开发构建，没走发版流程 */
export type Channel = "release" | "beta" | "alpha" | "dev";

export interface ModFile {
  loader: Loader;
  /** 文件名，带渠道（Release 不带），如 numen-neoforge-1.21.1-0.1.6-alpha.jar、numen-neoforge-1.21.1-0.1.6.jar */
  name: string;
  size: number;
  /** 服务器收到文件后自己算的，不是上传方报的 */
  sha256: string;
  sha512: string;
  /** CDN 上的地址：版本号在路径里，内容永不变，可以长期缓存 */
  url: string;
}

/**
 * 改动的种类，对应提交说明的类型（Conventional Commits）：feat 新功能、perf/refactor 改进、fix 修复，
 * 带 ! 的是不兼容的改动。发版流程生成更新日志时按它分组。
 */
export type ChangeKind = "feat" | "improve" | "fix" | "breaking";

/** 更新日志里同一种改动的几条 */
export interface ChangeGroup {
  kind: ChangeKind;
  items: readonly string[];
}

/**
 * 一次发版或一次开发构建：同一个提交、同一个 MC 版本，每个加载器一个文件。
 * 发布版本由「MC 版本 + 版本号 + 渠道」确定：同一个版本号可以在 alpha、beta、release 各发一次
 * （同模组仓库的 Release 名「0.1.5-beta」），下载页先选版本号、再在这个版本的几个渠道里挑。
 */
export interface ModBuild {
  id: string;
  /** 发布版本是 0.1.6 这样的版本号；开发构建是它基于的版本号 */
  version: string;
  mc: string;
  channel: Channel;
  publishedAt: Date;
  commit: { sha: string; message: string };
  changelog: readonly ChangeGroup[];
  files: readonly ModFile[];
}

/** 一个 MC 版本和它有哪些加载器（新的在前） */
export interface McTarget {
  mc: string;
  loaders: readonly Loader[];
}

export interface DownloadData {
  targets: readonly McTarget[];
  /** 发布版本，新的在前 */
  releases: readonly ModBuild[];
  /** 开发构建，新的在前；每个 MC 版本只留最近几个 */
  devBuilds: readonly ModBuild[];
}
