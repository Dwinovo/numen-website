import { type Catalog, personaKind, pluginKind, type SubmitVersionInput, skillKind } from "@numen/catalog";
import { isAppError } from "@numen/kernel";
import { MemoryObjectStorage } from "@numen/kernel/testing";
import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildArchive, sha256 } from "./archive";
import { checkPackageFiles } from "./files";
import { createPublishing, type ReviewPolicy } from "./publishing";

const enc = new TextEncoder();
const file = (path: string, text: string) => ({ path, bytes: enc.encode(text) });
const skill = (name = "mining") => `---\nname: ${name}\ndescription: Find ores\n---\n# 挖矿\n`;

describe("checkPackageFiles", () => {
  const problems = (files: { path: string; bytes: Uint8Array }[]) => {
    const r = checkPackageFiles(skillKind.limits, files);
    return r.ok ? [] : r.problems;
  };

  it("统一路径分隔符，去掉开头的 ./", () => {
    const r = checkPackageFiles(skillKind.limits, [file(".\\references\\a.md", "x")]);
    expect(r.ok && r.files[0]?.path).toBe("references/a.md");
  });

  it.each(["../escape.md", "/abs.md", "C:/x.md", "a//b.md", ".hidden.md", "img.png", "noext", "a/./b.md"])(
    "拒绝 %s",
    (path) => {
      expect(problems([file(path, "x")])).toHaveLength(1);
    },
  );

  it("拒绝非 UTF-8、二进制、超大、大小写重名", () => {
    expect(problems([{ path: "a.md", bytes: new Uint8Array([0xff, 0xfe, 0x00]) }])).toHaveLength(1);
    expect(problems([file("a.md", "a\u0000b")])).toHaveLength(1);
    expect(problems([file("a.md", "x".repeat(256 * 1024 + 1))])).toHaveLength(1);
    expect(problems([file("A.md", "x"), file("a.md", "y")])).toHaveLength(1);
  });
});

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
    const kinds = [skillKind, personaKind, pluginKind];
    const catalog = {
      kinds: { get: (key: string) => kinds.find((k) => k.key === key)! },
      packageObjectKey: (r: { name: string }, digest: string) => `pkg/${r.name}/${digest}.zip`,
      submitVersion: async (input: SubmitVersionInput) => {
        submitted.push(input);
        return { resourceId: "r1", versionId: "v1" };
      },
    } as unknown as Catalog;
    const storage = new MemoryObjectStorage();
    const publishing = createPublishing({ catalog, storage, reviewPolicy: async () => decision });
    return { publishing, submitted, storage };
  }
  const common = { authorId: "a1", submittedBy: "a1", license: "CC-BY-4.0", tags: [], version: "1.0.0", input: {} };

  it("技能：打包存进对象存储，按审核策略决定是否直接公开", async () => {
    const { publishing, submitted, storage } = setup("review");
    const result = await publishing.publishPackage({
      ...common,
      kind: "skill",
      files: [file("SKILL.md", skill()), file("references/ores.md", "铁矿在 y=16")],
    });
    expect(result.status).toBe("pending_review");
    const input = submitted[0]!;
    expect(input.publish).toBe(false);
    expect(input.meta.name).toBe("mining");
    expect(input.files.map((f) => f.path)).toEqual(["SKILL.md", "references/ores.md"]);
    if (input.payload.delivery !== "package") throw new Error("应该是文件包");
    const zip = unzipSync(storage.objects.get(input.payload.objectKey)!.body);
    expect(Object.keys(zip).sort()).toEqual(["mining/SKILL.md", "mining/references/ores.md"]);
  });

  it("不合格的内容不上传、不记录，问题一起返回", async () => {
    const { publishing, submitted, storage } = setup("publish");
    const error = await publishing
      .publishPackage({ ...common, kind: "skill", files: [file("SKILL.md", "没有元信息"), file("x.exe", "x")] })
      .catch((e: unknown) => e);
    expect(isAppError(error) && error.code).toBe("publishing.rejected");
    expect(submitted).toHaveLength(0);
    expect(storage.objects.size).toBe(0);
  });

  it("插件：检查链接后直接记录", async () => {
    const { publishing, submitted } = setup("publish");
    const result = await publishing.publishLinks({
      ...common,
      kind: "plugin",
      input: { name: "numen-create", title: "机械动力联动", summary: "让智能体会用机械动力" },
      links: [{ platform: "modrinth", url: " https://modrinth.com/mod/numen-create " }],
    });
    expect(result.status).toBe("published");
    expect(submitted[0]?.payload).toEqual({
      delivery: "link",
      links: [{ platform: "modrinth", url: "https://modrinth.com/mod/numen-create" }],
    });
  });
});
