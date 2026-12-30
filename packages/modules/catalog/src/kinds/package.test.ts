import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkLinkDraft, checkPackageDraft } from "./draft";
import { checkManifest, checkPackageFiles } from "./package";
import { personaKind } from "./persona";
import { pluginKind } from "./plugin";
import { skillKind } from "./skill";

const enc = new TextEncoder();
const file = (path: string, text: string) => ({ path, bytes: enc.encode(text) });
const skill = (name = "mining") => `---\nname: ${name}\ndescription: Find ores\n---\n# 挖矿\n`;

describe("checkPackageFiles", () => {
  const problems = (files: { path: string; bytes: Uint8Array }[]) => {
    const r = checkPackageFiles(skillKind, files);
    return r.ok ? [] : r.problems;
  };

  it("统一路径分隔符，去掉开头的 ./ 和 BOM", () => {
    const r = checkPackageFiles(skillKind, [file(".\\references\\a.md", "\uFEFFx")]);
    expect(r.ok && r.files[0]).toEqual({ path: "references/a.md", text: "x" });
  });

  it.each(["../escape.md", "/abs.md", "C:/x.md", "a//b.md", ".hidden.md", "img.png", "noext", "a/./b.md"])(
    "拒绝 %s，问题标在这个文件上",
    (path) => {
      expect(problems([file(path, "x")])).toEqual([expect.objectContaining({ field: "files", key: path })]);
    },
  );

  it("拒绝非 UTF-8、二进制、超大、大小写重名", () => {
    expect(problems([{ path: "a.md", bytes: new Uint8Array([0xff, 0xfe, 0x00]) }])).toHaveLength(1);
    expect(problems([file("a.md", "a\u0000b")])).toHaveLength(1);
    expect(problems([file("a.md", "x".repeat(256 * 1024 + 1))])).toHaveLength(1);
    expect(problems([file("A.md", "x"), file("a.md", "y")])).toHaveLength(1);
  });

  it("只看路径和大小就能先查数量和总大小，不用读内容", () => {
    const many = Array.from({ length: 65 }, (_, i) => ({ path: `f${i}.md`, size: 1 }));
    const r = checkManifest(skillKind, many);
    expect(r.problems.map((p) => [p.field, p.key])).toEqual([["files", undefined]]);
    expect(r.paths).toHaveLength(65);
  });
});

describe("人设原始文件", () => {
  const names: { valid: string[]; invalid: string[] } = JSON.parse(
    readFileSync(new URL("../../../../../docs/api/examples/persona-file-names.json", import.meta.url), "utf8"),
  );
  const input = { name: "river-guide", summary: "向导" };
  const draft = (path: string, text = "文本") =>
    checkPackageDraft(personaKind, { input: { ...input, title: "独立标题" }, files: [file(path, text)] });

  it("逐项核对契约的原名正反例，保留空格、组合字符和大小写", () => {
    for (const path of names.valid) {
      expect(draft(path).meta, path).toMatchObject({ readmePath: path, title: "独立标题" });
    }
    for (const path of [...names.invalid, "x\uD800.md"]) {
      expect(draft(path).problems, path).toContainEqual(expect.objectContaining({ field: "files", key: path }));
    }
  });

  it("判空不改写正文，按原始 UTF-8 字节限制大小", () => {
    for (const text of ["", "\uFEFF \r\n", "\u0085", "x\u0000", "x".repeat(32769)]) {
      expect(draft("小溪.md", text).meta).toBeNull();
    }
    expect(draft("小溪.md", "x".repeat(32768)).problems).toEqual([]);
    const text = "\uFEFF---\r\nname: 标题\r\n---\r\n 正文 \r\n";
    expect(draft("小溪.md", text).files).toEqual([{ path: "小溪.md", text }]);
    expect(checkPackageDraft(personaKind, { input, files: [file("小溪.md", "x"), file("2.md", "x")] }).meta).toBeNull();
    expect(
      checkPackageDraft(personaKind, { input, files: [{ path: "小溪.md", bytes: new Uint8Array([0xff]) }] }).meta,
    ).toBeNull();
  });
});

describe("checkPackageDraft", () => {
  it("文件和元信息都对：给出元信息和规范化后的文件", () => {
    const r = checkPackageDraft(skillKind, {
      input: { title: "挖矿" },
      files: [file("SKILL.md", skill()), file("references/ores.md", "铁矿")],
    });
    expect(r.problems).toEqual([]);
    expect(r.meta).toEqual({ name: "mining", title: "挖矿", summary: "Find ores", readmePath: "SKILL.md" });
    expect(r.files.map((f) => f.path)).toEqual(["SKILL.md", "references/ores.md"]);
  });

  it("文件不合格时不再看内容；内容的问题标在入口文件上，和表单不一致的标在短名上", () => {
    const bad = checkPackageDraft(skillKind, { input: {}, files: [file("SKILL.md", skill()), file("x.exe", "x")] });
    expect([bad.meta, bad.files, bad.problems.map((p) => p.key)]).toEqual([null, [], ["x.exe"]]);

    const mismatch = checkPackageDraft(skillKind, {
      input: { name: "other" },
      files: [file("SKILL.md", "---\nname: mining\n---\n正文")],
    });
    expect(mismatch.problems.map((p) => [p.field, p.key])).toEqual([
      ["name", undefined],
      ["files", "SKILL.md"],
    ]);
  });

  it("人设：元信息的问题标在各自的字段上", () => {
    const r = checkPackageDraft(personaKind, { input: { summary: "x".repeat(201) }, files: [file("团子.md", "猫娘")] });
    expect(r.problems.map((p) => p.field)).toEqual(["name", "summary"]);
  });
});

describe("checkLinkDraft", () => {
  it("去掉空白；链接的问题标在对应的平台上", () => {
    const r = checkLinkDraft(pluginKind, {
      input: { name: "numen-create", title: "机械动力联动", summary: "让智能体会用机械动力" },
      links: [
        { platform: "modrinth", url: " https://modrinth.com/mod/x " },
        { platform: "curseforge", url: "https://www.mcbbs.net/thread-1" },
      ],
    });
    expect(r.links[0]?.url).toBe("https://modrinth.com/mod/x");
    expect(r.problems.map((p) => [p.field, p.key])).toEqual([["links", "curseforge"]]);
    expect(r.meta?.name).toBe("numen-create");
  });
});
