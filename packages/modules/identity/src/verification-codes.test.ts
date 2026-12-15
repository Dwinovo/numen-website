import { AppError, type HumanVerifier } from "@numen/kernel";
import { ManualClock, MemoryRateLimiter, MemoryTtlStore } from "@numen/kernel/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { createVerificationCodes, type VerificationCodeDelivery } from "./verification-codes";

const noHumanCheck: HumanVerifier = { challenge: () => null, verify: async () => true };
/** 只认 ticket=good 的假验证码，挑战里带上 appId */
const fakeCaptcha: HumanVerifier = {
  challenge: () => ({ provider: "fake", params: { appId: "42" } }),
  verify: async (proof) => proof.ticket === "good",
};

function setup(human: HumanVerifier = noHumanCheck) {
  const clock = new ManualClock();
  const sent: ({ channel: string } & VerificationCodeDelivery)[] = [];
  let next = 0;
  const record = (channel: string) => async (delivery: VerificationCodeDelivery) => {
    sent.push({ channel, ...delivery });
  };
  const pv = createVerificationCodes({
    store: new MemoryTtlStore(clock),
    rateLimiter: new MemoryRateLimiter(clock),
    human,
    secret: "test-secret",
    generateCode: () => String(123456 + next++),
    senders: { phone: record("phone"), email: record("email") },
  });
  return { clock, sent, pv };
}

const client = { ip: "1.2.3.4", port: null, userAgent: null };
const code = (e: unknown) => (e instanceof AppError ? e.code : String(e));

describe("verification codes", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it("sends a code to the normalized number and accepts it once", async () => {
    await t.pv.sendCode("phone", "138 0013 8000", "register", client);
    expect(t.sent).toEqual([
      { channel: "phone", target: "+8613800138000", code: "123456", ttlMinutes: 5, purpose: "register" },
    ]);

    await expect(t.pv.verifyCode("phone", "+8613800138000", "register", "123456")).resolves.toEqual({
      target: "+8613800138000",
    });
    await expect(t.pv.verifyCode("phone", "13800138000", "register", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("rejects invalid numbers before sending anything", async () => {
    await expect(t.pv.sendCode("phone", "12345", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.phone_invalid",
    );
    expect(t.sent).toHaveLength(0);
  });

  it("does not let a code for one purpose be used for another", async () => {
    await t.pv.sendCode("phone", "13800138000", "register", client);
    await expect(t.pv.verifyCode("phone", "13800138000", "change_phone", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("expires codes after five minutes", async () => {
    await t.pv.sendCode("phone", "13800138000", "login", client);
    t.clock.advance(301);
    await expect(t.pv.verifyCode("phone", "13800138000", "login", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("burns the code after five wrong attempts", async () => {
    await t.pv.sendCode("phone", "13800138000", "login", client);
    for (let i = 0; i < 5; i++) {
      await expect(t.pv.verifyCode("phone", "13800138000", "login", "000000")).rejects.toSatisfy(
        (e) => code(e) === "identity.code_mismatch",
      );
    }
    await expect(t.pv.verifyCode("phone", "13800138000", "login", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_too_many_attempts",
    );
  });

  it("enforces a 60 second cooldown per number", async () => {
    await t.pv.sendCode("phone", "13800138000", "register", client);
    await expect(t.pv.sendCode("phone", "13800138000", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.code_rate_limited",
    );
    t.clock.advance(60);
    await expect(t.pv.sendCode("phone", "13800138000", "register", client)).resolves.toMatchObject({
      expiresInSeconds: 300,
    });
  });

  it("caps how many codes one IP can request", async () => {
    for (let i = 0; i < 20; i++)
      await t.pv.sendCode("phone", `1380013${String(i).padStart(4, "0")}`, "register", client);
    await expect(t.pv.sendCode("phone", "13900139000", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.code_rate_limited",
    );
  });

  it("drops the stored code when the sender fails", async () => {
    const clock = new ManualClock();
    const down = async () => {
      throw new Error("provider down");
    };
    const pv = createVerificationCodes({
      store: new MemoryTtlStore(clock),
      rateLimiter: new MemoryRateLimiter(clock),
      human: noHumanCheck,
      secret: "s",
      generateCode: () => "111111",
      senders: { phone: down, email: down },
    });
    await expect(pv.sendCode("phone", "13800138000", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.code_send_failed" && (e as AppError).details?.retryAfterSeconds === 60,
    );
    await expect(pv.verifyCode("phone", "13800138000", "register", "111111")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("asks for a human check before sending, and only sends with a valid proof", async () => {
    const h = setup(fakeCaptcha);
    const required = await h.pv.sendCode("phone", "13800138000", "register", client).catch((e: unknown) => e);
    expect(required).toBeInstanceOf(AppError);
    expect(required).toMatchObject({
      code: "identity.human_check_required",
      details: { challenge: { provider: "fake", params: { appId: "42" } } },
    });
    await expect(h.pv.sendCode("phone", "13800138000", "register", client, { ticket: "bad" })).rejects.toSatisfy(
      (e) => code(e) === "identity.human_check_failed",
    );
    expect(h.sent).toHaveLength(0);

    // 没通过的请求不占发送额度：通过后马上就能发
    await h.pv.sendCode("phone", "13800138000", "register", client, { ticket: "good" });
    expect(h.sent).toHaveLength(1);
  });

  it("sends codes to email addresses too, normalized to lower case", async () => {
    await t.pv.sendCode("email", "  Steve@Example.COM ", "reset_password", client);
    expect(t.sent).toEqual([
      { channel: "email", target: "steve@example.com", code: "123456", ttlMinutes: 5, purpose: "reset_password" },
    ]);
    await expect(t.pv.verifyCode("email", "steve@example.com", "reset_password", "123456")).resolves.toEqual({
      target: "steve@example.com",
    });
  });

  it("rejects invalid email addresses before sending anything", async () => {
    await expect(t.pv.sendCode("email", "not-an-email", "reset_password", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.email_invalid",
    );
    expect(t.sent).toHaveLength(0);
  });

  it("keeps channels apart: a code sent to one channel is not valid on another", async () => {
    await t.pv.sendCode("phone", "13800138000", "reset_password", client);
    await expect(t.pv.verifyCode("email", "a@b.cn", "reset_password", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });
});
