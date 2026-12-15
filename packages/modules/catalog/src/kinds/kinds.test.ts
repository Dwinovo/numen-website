import { describe, expect, it } from "vitest";
import { nextVersions } from "../semver";
import { checkVersion } from "../submission";
import { parseFrontmatter } from "./frontmatter";
import { checkLinks } from "./links";
import { personaKind } from "./persona";
import { pluginKind } from "./plugin";
import { skillKind } from "./skill";

const skillMd = (front: string, body = "# 正文\n内容") => `---\n${front}\n---\n${body}`;

describe("parseFrontmatter", () => {
  it("和模组一样：单行键值，去掉引号，分隔线两边可以有空格", () => {
    const r = parseFrontmatter(`--- \r\nname: "mining"\ndescription: 挖矿: 找矿和下矿\n---\n正文`);
    expect(r.ok && [...r.fields]).toEqual([
      ["name", "mining"],
      ["description", "挖矿: 找矿和下矿"],
    ]);
    expect(r.ok && r.body).toBe("正文");
  });

  it("没有开头、没有结尾、重复键、不是键值的行都算错", () => {
    expect(parseFrontmatter("name: x").ok).toBe(false);
    expect(parseFrontmatter("---\nname: x\n").ok).toBe(false);
    expect(parseFrontmatter("---\nname: x\nname: y\n---\n").ok).toBe(false);
    expect(parseFrontmatter("---\n- item\n---\n").ok).toBe(false);
  });
});

describe("skillKind.inspect", () => {
  const files = (front: string) => [{ path: "SKILL.md", text: skillMd(front) }];

  it("从 SKILL.md 取短名和简介，显示名可以由表单覆盖", () => {
    const r = skillKind.inspect(files("name: mining_and_ores\ndescription: Find ores"), { title: "挖矿" });
    expect(r).toEqual({
      ok: true,
      meta: { name: "mining_and_ores", title: "挖矿", summary: "Find ores", readmePath: "SKILL.md" },
    });
  });

  it("一次列出所有问题", () => {
    // 多了 version、name 不合格、和表单短名不一致、缺 description
    const r = skillKind.inspect(files("name: Bad Name\nversion: 2"), { name: "other" });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.problems).toHaveLength(4);
  });

  it("没有 SKILL.md", () => {
    expect(skillKind.inspect([{ path: "README.md", text: "x" }], {}).ok).toBe(false);
  });
});

describe("personaKind.inspect", () => {
  it("显示名默认取文件名，短名和简介必填", () => {
    const file = [{ path: "团子.md", text: "## 身份\n猫娘" }];
    expect(personaKind.inspect(file, { name: "tuanzi", summary: "好奇的猫娘" })).toEqual({
      ok: true,
      meta: { name: "tuanzi", title: "团子", summary: "好奇的猫娘", readmePath: "团子.md" },
    });
    expect(personaKind.inspect(file, {}).ok).toBe(false);
  });
});

describe("checkLinks", () => {
  it("域名必须和平台一致，必须 https，至少一个", () => {
    expect(checkLinks(pluginKind, [{ platform: "modrinth", url: "https://modrinth.com/mod/x" }])).toEqual([]);
    expect(checkLinks(pluginKind, [{ platform: "modrinth", url: "https://evil.com/mod/x" }])).toHaveLength(1);
    expect(checkLinks(pluginKind, [{ platform: "github", url: "http://github.com/a/b" }])).toHaveLength(1);
    expect(checkLinks(pluginKind, [])).toHaveLength(1);
  });
});

describe("版本号", () => {
  it("三个候选：修订、次版本、主版本", () => {
    expect(nextVersions("1.2.9")).toEqual({ patch: "1.2.10", minor: "1.3.0", major: "2.0.0" });
  });

  it("格式不对、不比已有的大都标在版本号上", () => {
    expect(checkVersion("1.0.0", null)).toBeNull();
    expect(checkVersion("v1", null)?.field).toBe("version");
    expect(checkVersion("1.2.0", "1.2.0")?.message).toBe("版本号要比已有的 1.2.0 大");
    expect(checkVersion("1.10.0", "1.9.0")).toBeNull();
  });
});
