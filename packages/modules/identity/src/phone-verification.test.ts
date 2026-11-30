import { AppError } from "@numen/kernel";
import { ManualClock, MemoryRateLimiter, MemoryTtlStore } from "@numen/kernel/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { createPhoneVerification } from "./phone-verification";

function setup() {
  const clock = new ManualClock();
  const sent: { phone: string; code: string; ttl: number }[] = [];
  let next = 0;
  const pv = createPhoneVerification({
    store: new MemoryTtlStore(clock),
    rateLimiter: new MemoryRateLimiter(clock),
    secret: "test-secret",
    generateCode: () => String(123456 + next++),
    sendCode: async (phone, code, ttl) => {
      sent.push({ phone, code, ttl });
    },
  });
  return { clock, sent, pv };
}

const client = { ip: "1.2.3.4", port: null, userAgent: null };
const code = (e: unknown) => (e instanceof AppError ? e.code : String(e));

describe("phone verification", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it("sends a code to the normalized number and accepts it once", async () => {
    await t.pv.sendCode("138 0013 8000", "register", client);
    expect(t.sent).toEqual([{ phone: "+8613800138000", code: "123456", ttl: 5 }]);

    await expect(t.pv.verifyCode("+8613800138000", "register", "123456")).resolves.toEqual({
      phone: "+8613800138000",
    });
    await expect(t.pv.verifyCode("13800138000", "register", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("rejects invalid numbers before sending anything", async () => {
    await expect(t.pv.sendCode("12345", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.phone_invalid",
    );
    expect(t.sent).toHaveLength(0);
  });

  it("does not let a code for one purpose be used for another", async () => {
    await t.pv.sendCode("13800138000", "register", client);
    await expect(t.pv.verifyCode("13800138000", "change_phone", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("expires codes after five minutes", async () => {
    await t.pv.sendCode("13800138000", "login", client);
    t.clock.advance(301);
    await expect(t.pv.verifyCode("13800138000", "login", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });

  it("burns the code after five wrong attempts", async () => {
    await t.pv.sendCode("13800138000", "login", client);
    for (let i = 0; i < 5; i++) {
      await expect(t.pv.verifyCode("13800138000", "login", "000000")).rejects.toSatisfy(
        (e) => code(e) === "identity.code_mismatch",
      );
    }
    await expect(t.pv.verifyCode("13800138000", "login", "123456")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_too_many_attempts",
    );
  });

  it("enforces a 60 second cooldown per number", async () => {
    await t.pv.sendCode("13800138000", "register", client);
    await expect(t.pv.sendCode("13800138000", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.code_rate_limited",
    );
    t.clock.advance(60);
    await expect(t.pv.sendCode("13800138000", "register", client)).resolves.toMatchObject({ expiresInSeconds: 300 });
  });

  it("caps how many codes one IP can request", async () => {
    for (let i = 0; i < 20; i++) await t.pv.sendCode(`1380013${String(i).padStart(4, "0")}`, "register", client);
    await expect(t.pv.sendCode("13900139000", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.code_rate_limited",
    );
  });

  it("drops the stored code when the sender fails", async () => {
    const clock = new ManualClock();
    const pv = createPhoneVerification({
      store: new MemoryTtlStore(clock),
      rateLimiter: new MemoryRateLimiter(clock),
      secret: "s",
      generateCode: () => "111111",
      sendCode: async () => {
        throw new Error("provider down");
      },
    });
    await expect(pv.sendCode("13800138000", "register", client)).rejects.toSatisfy(
      (e) => code(e) === "identity.code_send_failed",
    );
    await expect(pv.verifyCode("13800138000", "register", "111111")).rejects.toSatisfy(
      (e) => code(e) === "identity.code_expired",
    );
  });
});
