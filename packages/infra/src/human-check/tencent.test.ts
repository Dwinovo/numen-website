import { createDecipheriv } from "node:crypto";
import { describe, expect, it } from "vitest";
import { TencentHumanVerifier } from "./tencent";

const appSecretKey = "abcdefghijklmnopqrstuvwxy"; // 25 个字符，要循环补足到 32 字节

describe("TencentHumanVerifier", () => {
  const verifier = new TencentHumanVerifier({
    secretId: "id",
    secretKey: "key",
    appId: "123456789",
    appSecretKey,
    clock: () => new Date(1710144972_000),
  });

  it("encrypts appId&seconds&ttl with AES-256-CBC and puts the IV in front", () => {
    const iv = Buffer.from("0123456789012345");
    const out = Buffer.from(verifier.aidEncrypted(iv), "base64");
    expect(out.subarray(0, 16)).toEqual(iv);

    const key = Buffer.from(`${appSecretKey}${appSecretKey.slice(0, 7)}`);
    const decipher = createDecipheriv("aes-256-cbc", key, iv);
    const plain = Buffer.concat([decipher.update(out.subarray(16)), decipher.final()]).toString();
    expect(plain).toBe("123456789&1710144972&600");
  });

  it("issues a fresh challenge with the app id and encrypted check string", () => {
    const a = verifier.challenge();
    const b = verifier.challenge();
    expect(a).toMatchObject({ provider: "tencent", params: { appId: "123456789", aidEncryptedType: "cbc" } });
    expect(a.params.aidEncrypted).not.toBe(b.params.aidEncrypted);
  });
});
