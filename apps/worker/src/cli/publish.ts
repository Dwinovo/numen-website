import { readdir, readFile, stat } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { parseArgs } from "node:util";
import { createContainer } from "@numen/composition";
import { SYSTEM_ACTOR } from "@numen/kernel";

/**
 * 在服务器上直接发布资源（pnpm --filter @numen/worker run publish-resource ...），主要用来上架官方技能和人设（作者是系统账号，直接公开）。
 * 普通用户走网页发布（/publish），进审核队列。
 * 不是官方账号的资源会进审核队列，worker 在运行时才会开始审核。
 *
 *   publish-resource skill <文件夹> --author numen --title 建筑设计
 *   publish-resource persona <文件.md> --author numen --name tuanzi --summary "好奇的猫娘"
 *   publish-resource plugin --author someone --name numen-create --title 机械动力联动 --summary "…" \
 *     --link modrinth=https://modrinth.com/mod/xxx
 */
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    author: { type: "string" },
    name: { type: "string" },
    title: { type: "string" },
    summary: { type: "string" },
    license: { type: "string", default: "CC-BY-4.0" },
    version: { type: "string", default: "1.0.0" },
    notes: { type: "string", default: "" },
    link: { type: "string", multiple: true, default: [] },
  },
});

const [kindKey, source] = positionals;
if (!kindKey || !values.author) {
  console.error(
    "用法：publish <类型> [文件夹或文件] --author <用户名> [--name --title --summary --license --version --link 平台=网址]",
  );
  process.exit(2);
}

/** 读文件夹（递归）或单个文件，路径相对于文件夹 */
async function readSource(path: string, single: boolean) {
  if ((await stat(path)).isFile()) return [{ path: basename(path), bytes: new Uint8Array(await readFile(path)) }];
  if (single) throw new Error("请指定单个 Markdown 文件");
  const entries = await readdir(path, { recursive: true, withFileTypes: true });
  return Promise.all(
    entries
      .filter((e) => e.isFile())
      .map(async (e) => {
        const full = join(e.parentPath, e.name);
        return { path: relative(path, full).replaceAll("\\", "/"), bytes: new Uint8Array(await readFile(full)) };
      }),
  );
}

const container = createContainer();
try {
  const author = await container.identity.accounts.profileByUsername(values.author);
  if (!author) throw new Error(`用户 ${values.author} 不存在`);
  const kind = container.catalog.kinds.get(kindKey);
  const common = {
    kind: kind.key,
    authorId: author.userId,
    input: { name: values.name, title: values.title, summary: values.summary },
    license: values.license,
    version: values.version,
    notes: values.notes,
  };

  const result =
    kind.delivery === "package"
      ? await (async () => {
          if (!source) throw new Error("文件包类资源要给出文件夹或文件路径");
          const files = await readSource(source, kind.install.format === "markdown");
          return container.publishing.publishPackage({ ...common, files }, SYSTEM_ACTOR);
        })()
      : await container.publishing.publishLinks(
          {
            ...common,
            links: values.link.map((pair) => {
              const at = pair.indexOf("=");
              return { platform: pair.slice(0, at), url: pair.slice(at + 1) };
            }),
          },
          SYSTEM_ACTOR,
        );
  console.info(
    `${kind.label} ${author.username}/${result.name} ${values.version}：${result.status === "published" ? "已公开" : "等待审核"}`,
  );
} catch (error) {
  const details = (error as { details?: { problems?: { message: string }[] } }).details;
  console.error(error instanceof Error ? error.message : error);
  for (const p of details?.problems ?? []) console.error(`  - ${p.message}`);
  process.exitCode = 1;
} finally {
  await container.close();
}
