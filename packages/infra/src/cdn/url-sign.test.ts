import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { edgeOneTypeASigner } from "./url-sign";

describe("edgeOneTypeASigner", () => {
  it("appends sign=timestamp-rand-uid-md5(path-timestamp-rand-uid-key)", () => {
    const sign = edgeOneTypeASigner("secret", { now: () => new Date(1700000000_000), rand: () => "abc" });
    const url = sign("https://files.example.com/catalog/packages/skill/u1/x/hash.zip");
    const md5 = createHash("md5").update("/catalog/packages/skill/u1/x/hash.zip-1700000000-abc-0-secret").digest("hex");
    expect(url).toBe(`https://files.example.com/catalog/packages/skill/u1/x/hash.zip?sign=1700000000-abc-0-${md5}`);
  });
});
