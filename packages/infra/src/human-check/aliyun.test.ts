import { describe, expect, it, vi } from "vitest";
import { type AliyunCaptchaApi, AliyunHumanVerifier } from "./aliyun";

describe("AliyunHumanVerifier", () => {
  const make = (verify: AliyunCaptchaApi["verifyIntelligentCaptcha"], onUnavailable = vi.fn()) => ({
    verifier: new AliyunHumanVerifier({
      accessKeyId: "id",
      accessKeySecret: "secret",
      sceneId: "scene-1",
      prefix: "pre",
      api: { verifyIntelligentCaptcha: verify },
      onUnavailable,
    }),
    onUnavailable,
  });
  const answer = (verifyResult: boolean) =>
    vi.fn(
      async () => ({ body: { result: { verifyResult } } }) as never,
    ) as AliyunCaptchaApi["verifyIntelligentCaptcha"];
  const failWith = (error: unknown) =>
    vi.fn(async () => {
      throw error;
    }) as AliyunCaptchaApi["verifyIntelligentCaptcha"];

  it("gives the browser the scene and prefix", () => {
    expect(make(answer(true)).verifier.challenge()).toEqual({
      provider: "aliyun",
      params: { sceneId: "scene-1", prefix: "pre", region: "cn" },
    });
  });

  it("passes the param through unchanged with the server-side scene, and trusts VerifyResult", async () => {
    const ok = answer(true);
    expect(await make(ok).verifier.verify({ captchaVerifyParam: "opaque==" })).toBe(true);
    expect(ok).toHaveBeenCalledWith(expect.objectContaining({ captchaVerifyParam: "opaque==", sceneId: "scene-1" }));
    expect(await make(answer(false)).verifier.verify({ captchaVerifyParam: "x" })).toBe(false);
    expect(await make(ok).verifier.verify({})).toBe(false);
  });

  it("lets people through when Aliyun itself is down, but not on key, permission or billing errors", async () => {
    const down = make(failWith(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })));
    expect(await down.verifier.verify({ captchaVerifyParam: "x" })).toBe(true);
    expect(down.onUnavailable).toHaveBeenCalledOnce();
    expect(
      await make(failWith(Object.assign(new Error("5xx"), { statusCode: 503 }))).verifier.verify({
        captchaVerifyParam: "x",
      }),
    ).toBe(true);
    const denied = make(failWith(Object.assign(new Error("Forbidden.RAMUserAccessDenied"), { statusCode: 403 })));
    await expect(denied.verifier.verify({ captchaVerifyParam: "x" })).rejects.toThrow(/RAMUserAccessDenied/);
    expect(denied.onUnavailable).not.toHaveBeenCalled();
  });
});
