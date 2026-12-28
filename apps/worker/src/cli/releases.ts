import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { parseArgs } from "node:util";
import { createContainer } from "@numen/composition";
import { createStaticStorage, loadEnv } from "@numen/infra";
import { newId, SYSTEM_ACTOR } from "@numen/kernel";
import { CHANNELS, type Channel, uploadKey } from "@numen/releases";

/**
 * 运维用的模组发版命令（ADR releases 0001）。平时发版由模组仓库的工作流走接口（/api/mod-releases），
 * 这里管补登（比如接入之前已经发过的版本）和撤回：
 *
 *   releases stage <加载器>=<jar>...
 *       把 jar 传进静态资源桶等着登记，打印每个的 <加载器>=<uploadId>。只连对象存储，可以在运维自己的电脑上跑
 *       （服务器连不上 GitHub，jar 在本机下载好再传）
 *   releases publish --mc 1.21.1 --version 0.1.8 --channel beta --commit <40 位> [--published-at <时间>] \
 *       [--changelog-file <文件>] <加载器>=<uploadId>...
 *       登记一次发版，和接口走同一个 publish；更新日志不给文件就从标准输入读
 *   releases withdraw --mc 1.21.1 --version 0.1.8 --channel beta --reason "启动崩溃"
 *       撤回：下载页不再列出，文件删掉并刷新 CDN
 */
const [command, ...rest] = process.argv.slice(2);
const { values, positionals } = parseArgs({
  args: rest,
  allowPositionals: true,
  options: {
    mc: { type: "string" },
    version: { type: "string" },
    channel: { type: "string" },
    commit: { type: "string" },
    "published-at": { type: "string" },
    "changelog-file": { type: "string" },
    reason: { type: "string" },
  },
});

/** <加载器>=<值> 这样的参数 */
function pairs(): [string, string][] {
  return positionals.map((p) => {
    const at = p.indexOf("=");
    if (at <= 0) throw new Error(`参数要写成 <加载器>=<…>：${p}`);
    return [p.slice(0, at), p.slice(at + 1)];
  });
}

function target() {
  const { mc, version, channel } = values;
  if (!mc || !version || !channel) throw new Error("要给出 --mc、--version、--channel");
  if (!(CHANNELS as readonly string[]).includes(channel)) throw new Error(`渠道只能是 ${CHANNELS.join("、")}`);
  return { mc, version, channel: channel as Channel };
}

async function stage() {
  const { storage } = createStaticStorage(loadEnv());
  for (const [loader, file] of pairs()) {
    const uploadId = newId();
    await storage.put(uploadKey(uploadId), new Uint8Array(await readFile(file)), {
      contentType: "application/java-archive",
    });
    console.info(`${loader}=${uploadId}`);
  }
}

async function publish() {
  if (!values.commit) throw new Error("要给出 --commit");
  const changelog = values["changelog-file"]
    ? await readFile(values["changelog-file"], "utf8")
    : await text(process.stdin);
  const publishedAt = values["published-at"] ? new Date(values["published-at"]) : undefined;
  if (publishedAt && Number.isNaN(publishedAt.getTime())) throw new Error("--published-at 不是合法的时间");
  const container = createContainer();
  try {
    const { created, release } = await container.releases.publish(
      {
        ...target(),
        commit: values.commit,
        changelog,
        publishedAt,
        source: "命令行",
        files: pairs().map(([loader, uploadId]) => ({ loader, uploadId })),
      },
      SYSTEM_ACTOR,
    );
    console.info(`${created ? "已登记" : "没有变化"}：${release.mc} ${release.label}`);
    for (const f of release.files) console.info(`  ${f.loader}  ${f.size} B  ${f.sha256}  ${f.url ?? f.objectKey}`);
  } finally {
    await container.close();
  }
}

async function withdraw() {
  if (!values.reason) throw new Error("要给出 --reason");
  const container = createContainer();
  try {
    const { removedUrls } = await container.releases.withdraw(target(), values.reason, SYSTEM_ACTOR);
    await container.cdn.purgeUrls(removedUrls);
    console.info(`已撤回，删掉并刷新了 ${removedUrls.length} 个文件`);
  } finally {
    await container.close();
  }
}

const COMMANDS: Record<string, () => Promise<void>> = { stage, publish, withdraw };
const run = command ? COMMANDS[command] : undefined;
if (!run) {
  console.error("用法：releases stage|publish|withdraw …（见 apps/worker/src/cli/releases.ts 开头）");
  process.exit(2);
}
await run();
