import { describe, expect, it } from "vitest";
import { KeywordScanner } from "./keywords";

describe("KeywordScanner", () => {
  const scanner = KeywordScanner.parse("# 注释\n挂机\n!外挂\n\n");
  const scan = (text: string) => scanner.scan([{ source: "SKILL.md", text }]);

  it("普通词标记给人工，写明命中的词", async () => {
    expect(await scan("自动挂机")).toEqual({ verdict: "flag", reasons: ["「SKILL.md」含有「挂机」"] });
  });

  it("! 开头的词直接拒绝，原因里不出现词本身；全角也能匹配", async () => {
    const result = await scan("推荐ＡＢ外挂");
    expect(result.verdict).toBe("reject");
    expect(result.reasons.join()).not.toContain("外挂");
  });

  it("没命中就通过", async () => {
    expect(await scan("挖矿")).toEqual({ verdict: "pass", reasons: [] });
  });
});
