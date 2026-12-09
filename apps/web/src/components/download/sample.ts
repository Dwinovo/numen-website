/**
 * 设计预览用的样例数据（版本、提交说明取自模组仓库的真实记录，哈希和大小是编的）。
 * 接上发布模块后删掉这个文件，页面改为从服务端查。
 */
import type { ChangeGroup, DownloadData, Loader, McTarget, ModBuild } from "./types";

const FILES = "https://files.numenai.cn/mod";

/** 按种子生成固定的十六进制串，假装是哈希 */
function fakeHex(seed: string, length: number) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0;
  let out = "";
  while (out.length < length) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    out += (h >>> 0).toString(16).padStart(8, "0");
  }
  return out.slice(0, length);
}

const TARGETS: readonly McTarget[] = [
  "26.3",
  "26.2",
  "26.1.2",
  "1.21.11",
  "1.21.10",
  "1.21.8",
  "1.21.5",
  "1.21.4",
  "1.21.1",
  "1.21",
  "1.20.6",
  "1.20.4",
  "1.20.2",
  "1.20.1",
].map((mc) => ({ mc, loaders: (mc === "1.20.1" ? ["forge", "fabric"] : ["neoforge", "fabric"]) as Loader[] }));

function build(
  mc: string,
  version: string,
  channel: ModBuild["channel"],
  at: string,
  commit: { sha: string; message: string },
  changelog: readonly ChangeGroup[] = [],
): ModBuild {
  const loaders = TARGETS.find((t) => t.mc === mc)?.loaders ?? [];
  // 同一个版本号可以在几个渠道各发一次（0.1.5-alpha、0.1.5-beta、0.1.5），目录里带上渠道才不撞
  const dir = channel === "dev" ? `dev/${mc}/${commit.sha}` : `${mc}/${version}-${channel}`;
  return {
    id: `${mc}-${channel}-${channel === "dev" ? commit.sha : version}`,
    version,
    mc,
    channel,
    publishedAt: new Date(at),
    commit,
    changelog,
    files: loaders.map((loader) => {
      // 文件名带上渠道（Release 不带），同一版本的几个渠道下载下来分得清
      const suffix = channel === "dev" ? `+${commit.sha}` : channel === "release" ? "" : `-${channel}`;
      const name = `numen-${loader}-${mc}-${version}${suffix}.jar`;
      return {
        loader,
        name,
        size: 1_850_000 + (Number.parseInt(fakeHex(name, 5), 16) % 260_000),
        sha256: fakeHex(`${name}#256`, 64),
        sha512: fakeHex(`${name}#512`, 128),
        url: `${FILES}/${dir}/${name}`,
      };
    }),
  };
}

const CHANGELOG_016: readonly ChangeGroup[] = [
  {
    kind: "feat",
    items: ["双端模组：没装 Numen 或版本对不上的客户端进不来，给没装客户端的玩家留的那一层拿掉"],
  },
  {
    kind: "fix",
    items: [
      "卡上的粗体字按粗体的宽度折行与截断，排满一行时不再伸出卡外",
      "主人不想答也是一种回复，这次调用不再记成失败",
      "过程行的时长不算她等主人的时段（要主人作答的调用、挂着的许可）",
    ],
  },
];
const CHANGELOG_015: readonly ChangeGroup[] = [
  { kind: "feat", items: ["插件页：列出已装的插件和它们注册的能力", "智能体的回复支持 Markdown 粗体和列表"] },
  { kind: "improve", items: ["长距离寻路先粗后细，算路时间少了一半"] },
  { kind: "fix", items: ["击退留在服务端，挨打时不让原版撤回，不读速度包"] },
];
const CHANGELOG_014: readonly ChangeGroup[] = [
  { kind: "feat", items: ["世界里的数据进数据库，重进存档后她还记得做过的事"] },
];

const releases: ModBuild[] = [
  build(
    "1.21.1",
    "0.1.6",
    "alpha",
    "2026-12-08T22:45:00+08:00",
    { sha: "f58d59e", message: "chore: 版本号改为 0.1.6" },
    CHANGELOG_016,
  ),
  ...TARGETS.map((t) =>
    build(
      t.mc,
      "0.1.5",
      "beta",
      "2026-11-26T20:10:00+08:00",
      { sha: "b2c41d0", message: "chore: 版本号改为 0.1.5" },
      CHANGELOG_015,
    ),
  ),
  // 同一个版本先发 Alpha、再发 Beta（设计预览用：看同一版本有几个渠道时的样子）
  build(
    "1.21.1",
    "0.1.5",
    "alpha",
    "2026-11-18T21:00:00+08:00",
    { sha: "9a04e7b", message: "chore: 版本号改为 0.1.5" },
    CHANGELOG_015.slice(0, 1),
  ),
  build(
    "1.21.1",
    "0.1.4",
    "beta",
    "2026-11-09T21:30:00+08:00",
    { sha: "7e19a3c", message: "chore: 版本号改为 0.1.4" },
    CHANGELOG_014,
  ),
  build(
    "1.20.1",
    "0.1.4",
    "beta",
    "2026-11-09T21:30:00+08:00",
    { sha: "7e19a3c", message: "chore: 版本号改为 0.1.4" },
    CHANGELOG_014,
  ),
];

const DEV_1211: readonly [string, string, string][] = [
  ["f58d59e", "chore: 版本号改为 0.1.6", "2026-12-08T22:41:57+08:00"],
  ["37d4b1a", "chore(ai): 更新 models.dev 快照", "2026-12-08T22:41:46+08:00"],
  ["6c9ec81", "feat(net): 双端模组：没装 Numen 或版本对不上的客户端进不来", "2026-12-08T22:05:41+08:00"],
  ["f23f4d9", "fix(ui): 卡上的粗体字按粗体的宽度折行与截断", "2026-12-08T19:31:10+08:00"],
  ["efc3e83", "fix(ask): 主人不想答也是一种回复，这次调用不再记成失败", "2026-12-08T18:54:07+08:00"],
  ["1cd4924", "fix(ui): 过程行的时长不算她等主人的时段", "2026-12-08T18:39:40+08:00"],
];

const devBuilds: ModBuild[] = [
  ...DEV_1211.map(([sha, message, at]) => build("1.21.1", "0.1.6", "dev", at, { sha, message })),
  ...TARGETS.filter((t) => t.mc !== "1.21.1").map((t) =>
    build(t.mc, "0.1.5", "dev", "2026-12-07T16:20:00+08:00", {
      sha: fakeHex(t.mc, 7),
      message: "fix(body): 击退留在服务端，挨打时不让原版撤回，不读速度包",
    }),
  ),
];

export const SAMPLE_DOWNLOADS: DownloadData = { targets: TARGETS, releases, devBuilds };
