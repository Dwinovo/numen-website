import { personaKind, pluginKind, problem, skillKind } from "@numen/catalog/rules";
import { describe, expect, it } from "vitest";
import { publishInput, suggestName, summarize } from "./sections";

it("网站短名仅供首发时编辑，避开作者已有资源", () => {
  expect(suggestName("River Guide.md", new Set())).toBe("river-guide");
  for (const name of ["团子.md", "River Guide.md"]) {
    expect(suggestName(name, new Set(["river-guide"]))).toMatch(/^persona-[a-f0-9]{8}$/);
  }
});

const empty = { name: "", title: "", summary: "" };
const states = (r: ReturnType<typeof summarize>) => r.sections.map((s) => s.state);

describe("summarize", () => {
  it("还空着的必填项只算没填完，不标红", () => {
    const r = summarize({
      kind: personaKind,
      values: empty,
      lockedName: null,
      given: 1,
      problems: [problem("name", "短名需要…"), problem("summary", "要写一句简介")],
      meta: null,
      version: "1.0.0",
      previous: null,
    });
    expect(states(r)).toEqual(["ok", "ok", "todo", "ok"]);
    expect(r.sections[2]?.text).toBe("还要填短名、简介");
    expect([r.shown, r.ready]).toEqual([[], false]);
  });

  it("填了但不对的标红；链接和版本号的问题归到各自那一步", () => {
    const r = summarize({
      kind: pluginKind,
      values: { name: "x", title: "X", summary: "说明" },
      lockedName: null,
      given: 2,
      problems: [problem("name", "短名不对"), problem("links", "CurseForge 的链接不对", "curseforge")],
      meta: null,
      version: "1.0.0",
      previous: "1.0.0",
    });
    expect(states(r)).toEqual(["ok", "bad", "bad", "ok"]);
    expect(r.shown).toHaveLength(2);
  });

  it("全部通过才能提交；有上一版时写出比较", () => {
    const r = summarize({
      kind: skillKind,
      values: empty,
      lockedName: "mining",
      given: 3,
      problems: [],
      meta: { name: "mining", title: "mining", summary: "Find ores" },
      version: "1.3.0",
      previous: "1.2.0",
    });
    expect(r.ready).toBe(true);
    expect(r.sections.map((s) => s.text)).toEqual(["类型：技能", "文件都没问题", "短名 mining", "1.3.0 比 1.2.0 大"]);
    expect(r.sections[1]?.count).toBe("3 / 64");
  });
});

describe("publishInput", () => {
  it("不用填的不传，空的不传，锁定的短名总是传", () => {
    expect(publishInput(skillKind, { name: "ignored", title: " 挖矿 ", summary: "" }, null)).toEqual({ title: "挖矿" });
    expect(publishInput(personaKind, { name: "tuanzi", title: "", summary: "猫娘" }, "tuanzi")).toEqual({
      name: "tuanzi",
      summary: "猫娘",
    });
  });
});
