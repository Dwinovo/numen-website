import { type Catalog, personaKind, pluginKind, type SubmitVersionInput, skillKind } from "@numen/catalog";
import { type Actor, AppError, isAppError, SYSTEM_ACTOR } from "@numen/kernel";
import { ManualClock, MemoryObjectStorage, MemoryRateLimiter } from "@numen/kernel/testing";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildArchive, sha256 } from "./archive";
import { createPublishing, type ReviewPolicy } from "./publishing";

const enc = new TextEncoder();
const file = (path: string, text: string) => ({ path, bytes: enc.encode(text) });
const skill = (name = "mining") => `---\nname: ${name}\ndescription: Find ores\n---\n# 挖矿\n`;

describe("buildArchive", () => {
  it("同样的内容不论顺序，压缩包完全一样", () => {
    const a = buildArchive(
      [
        { path: "b.md", text: "2" },
        { path: "a.md", text: "1" },
      ],
      "x/",
    );
    const b = buildArchive(
      [
        { path: "a.md", text: "1" },
        { path: "b.md", text: "2" },
      ],
      "x/",
    );
    expect(sha256(a)).toBe(sha256(b));
    expect(Object.keys(unzipSync(a))).toEqual(["x/a.md", "x/b.md"]);
  });
});

describe("publishing", () => {
  function setup(decision: Awaited<ReturnType<ReviewPolicy>>) {
    const submitted: SubmitVersionInput[] = [];
    const submittedBy: Actor[] = [];
    const kinds = [skillKind, personaKind, pluginKind];
    const catalog = {
      kinds: { get: (key: string) => kinds.find((k) => k.key === key)! },
      packageObjectKey: (r: { name: string }, digest: string) => `pkg/${r.name}/${digest}.zip`,
      submitVersion: async (input: SubmitVersionInput, actor: Actor) => {
        submitted.push(input);
        submittedBy.push(actor);
        return { resourceId: "r1", versionId: "v1" };
      },
    } as unknown as Catalog;
    const storage = new MemoryObjectStorage();
    const publishing = createPublishing({
      catalog,
      storage,
      reviewPolicy: async () => decision,
      // a1 有发布权限，其他人没有
      authz: {
        async require(userId) {
          if (userId !== "a1") throw new AppError("forbidden", "identity.forbidden", "没有权限");
        },
      },
      rateLimiter: new MemoryRateLimiter(new ManualClock()),
    });
    return { publishing, submitted, submittedBy, storage };
  }
  const author: Actor = { userId: "a1", client: null };
  const common = { authorId: "a1", license: "CC-BY-4.0", version: "1.0.0", input: {} };

  it("技能：打包存进对象存储，按审核策略决定是否直接公开", async () => {
    const { publishing, submitted, submittedBy, storage } = setup("review");
    const result = await publishing.publishPackage(
      {
        ...common,
        kind: "skill",
        files: [file("SKILL.md", skill()), file("references/ores.md", "铁矿在 y=16")],
      },
      author,
    );
    expect(result.status).toBe("pending_review");
    const input = submitted[0]!;
    expect(input.publish).toBe(false);
    expect(submittedBy[0]).toBe(author);
    expect(input.meta.name).toBe("mining");
    expect(input.files.map((f) => f.path)).toEqual(["SKILL.md", "references/ores.md"]);
    if (!("objectKey" in input.payload)) throw new Error("应该是压缩包");
    const zip = unzipSync(storage.objects.get(input.payload.objectKey)!.body);
    expect(Object.keys(zip).sort()).toEqual(["mining/SKILL.md", "mining/references/ores.md"]);
  });

  it("人设只保存实际交付的 UTF-8 文件，不额外上传 ZIP", async () => {
    const { publishing, submitted, storage } = setup("publish");
    const content = "\uFEFF---\r\nname: 这也是正文\r\n---\r\n 你好\r\n河流向导 \r\n";
    await publishing.publishPackage(
      {
        ...common,
        kind: "persona",
        input: { name: "river-guide", summary: "向导" },
        files: [file("小溪.md", content)],
      },
      author,
    );
    const bytes = new TextEncoder().encode(content);
    expect(submitted[0]?.files).toEqual([{ content, path: "小溪.md", size: bytes.length, sha256: sha256(bytes) }]);
    expect(submitted[0]?.payload).toEqual({ delivery: "package", readmePath: "小溪.md" });
    expect(storage.objects.size).toBe(0);
  });

  it("不合格的内容不上传、不记录，问题一起返回", async () => {
    const { publishing, submitted, storage } = setup("publish");
    const error = await publishing
      .publishPackage({ ...common, kind: "skill", files: [file("SKILL.md", "没有元信息"), file("x.exe", "x")] }, author)
      .catch((e: unknown) => e);
    expect(isAppError(error) && error.code).toBe("publishing.rejected");
    expect(isAppError(error) && error.details?.problems).toEqual([
      expect.objectContaining({ field: "files", key: "x.exe" }),
    ]);
    expect(submitted).toHaveLength(0);
    expect(storage.objects.size).toBe(0);
  });

  it("插件：检查链接后直接记录", async () => {
    const { publishing, submitted } = setup("publish");
    const result = await publishing.publishLinks(
      {
        ...common,
        kind: "plugin",
        input: { name: "numen-create", title: "机械动力联动", summary: "让智能体会用机械动力" },
        links: [{ platform: "modrinth", url: " https://modrinth.com/mod/numen-create " }],
      },
      author,
    );
    expect(result.status).toBe("published");
    expect(submitted[0]?.payload).toEqual({
      delivery: "link",
      links: [{ platform: "modrinth", url: "https://modrinth.com/mod/numen-create" }],
    });
  });

  it("插件：信息填对了、链接不对也不记录", async () => {
    const { publishing, submitted } = setup("publish");
    const error = await publishing
      .publishLinks(
        {
          ...common,
          kind: "plugin",
          input: { name: "numen-create", title: "机械动力联动", summary: "让智能体会用机械动力" },
          links: [{ platform: "curseforge", url: "https://www.mcbbs.net/thread-1" }],
        },
        author,
      )
      .catch((e: unknown) => e);
    expect(isAppError(error) && error.code).toBe("publishing.rejected");
    expect(submitted).toHaveLength(0);
  });

  it("登录用户只能以自己的名义发布，要有发布权限；系统可以代发", async () => {
    const { publishing, submitted } = setup("publish");
    const persona = (authorId: string) => ({
      ...common,
      authorId,
      kind: "persona",
      input: { name: "tuanzi", summary: "好奇的猫娘" },
      files: [file("tuanzi.md", "# 团子")],
    });
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));
    expect(await code(publishing.publishPackage(persona("someone-else"), author))).toBe("publishing.not_author");
    expect(await code(publishing.publishPackage(persona("b2"), { userId: "b2", client: null }))).toBe(
      "identity.forbidden",
    );
    expect(await code(publishing.publishPackage(persona("official"), SYSTEM_ACTOR))).toBe("ok");
    expect(submitted.map((s) => s.authorId)).toEqual(["official"]);
  });
});
