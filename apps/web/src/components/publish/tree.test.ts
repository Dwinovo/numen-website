import { describe, expect, it } from "vitest";
import { buildTree, diffFiles } from "./tree";

describe("buildTree", () => {
  it("每层目录在前、文件在后，按名字排", () => {
    const rows = buildTree(["SKILL.md", "combos/parry.md", "combo.lua", "combos/boss/end.md", "combos/dodge.md"]);
    expect(rows.map((r) => `${"  ".repeat(r.depth)}${r.name}${r.dir ? "/" : ""}`)).toEqual([
      "combos/",
      "  boss/",
      "    end.md",
      "  dodge.md",
      "  parry.md",
      "combo.lua",
      "SKILL.md",
    ]);
    expect(rows[2]?.path).toBe("combos/boss/end.md");
  });
});

describe("diffFiles", () => {
  it("按路径和摘要分出新增、改动、没变、删掉", () => {
    const diff = diffFiles(
      [
        { path: "SKILL.md", sha256: "a" },
        { path: "old.md", sha256: "b" },
        { path: "parry.md", sha256: "c" },
      ],
      [
        { path: "SKILL.md", sha256: "a" },
        { path: "parry.md", sha256: "c2" },
        { path: "new.md", sha256: "d" },
      ],
    );
    expect([...diff.changes]).toEqual([
      ["SKILL.md", "unchanged"],
      ["parry.md", "changed"],
      ["new.md", "added"],
    ]);
    expect(diff.removed).toEqual(["old.md"]);
  });
});
