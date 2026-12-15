import { describe, expect, it } from "vitest";
import { identicon } from "./identicon";

describe("identicon", () => {
  it("同一个用户名（不分大小写）总是同一个图案", () => {
    expect(identicon("Dwinovo")).toEqual(identicon("dwinovo"));
    expect(identicon("dwinovo")).not.toEqual(identicon("steve"));
  });

  it("图案左右对称，格子都在 5×5 里", () => {
    for (const name of ["dwinovo", "steve", "alex", "言出法随"]) {
      const { hue, cells } = identicon(name);
      expect(hue).toBeGreaterThanOrEqual(0);
      expect(hue).toBeLessThan(360);
      const set = new Set(cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of cells) {
        expect(x >= 0 && x < 5 && y >= 0 && y < 5).toBe(true);
        expect(set.has(`${4 - x},${y}`)).toBe(true);
      }
    }
  });
});
