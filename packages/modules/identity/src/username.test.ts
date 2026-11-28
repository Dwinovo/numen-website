import { isAppError } from "@numen/kernel";
import { describe, expect, it } from "vitest";
import { normalizeUsername } from "./username";

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return isAppError(e) ? e.code : "other";
  }
  return "ok";
};

describe("normalizeUsername", () => {
  it("统一转小写、去掉首尾空格", () => {
    expect(normalizeUsername("  Steve_01 ")).toBe("steve_01");
  });

  it.each(["ab", "a".repeat(21), "-steve", "steve_", "ste ve", "史蒂夫", "st__eve", "a-_b"])("拒绝 %s", (name) => {
    expect(code(() => normalizeUsername(name))).toBe("identity.username_invalid");
  });

  it("拒绝保留名", () => {
    expect(code(() => normalizeUsername("Admin"))).toBe("identity.username_reserved");
  });

  it("接受合法的名字", () => {
    for (const name of ["abc", "a1-b2_c3", "x".repeat(20)]) expect(code(() => normalizeUsername(name))).toBe("ok");
  });
});
