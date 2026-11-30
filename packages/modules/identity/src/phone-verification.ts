import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import {
  AppError,
  type ClientInfo,
  type HumanProof,
  type HumanVerifier,
  type RateLimiter,
  type RateLimitRule,
  type TtlStore,
} from "@numen/kernel";
import { normalizePhone } from "./phone";

/** 验证码用在哪：不同用途的验证码互不通用。 */
export type VerificationPurpose = "register" | "login" | "change_phone" | "reset_password";

/**
 * 把验证码送到用户手里。identity 只关心「送到」，不关心走短信还是别的渠道，
 * 由组装入口接到 notification 模块上。
 */
export type VerificationCodeSender = (phoneE164: string, code: string, ttlMinutes: number) => Promise<void>;

export interface PhoneVerificationDeps {
  store: TtlStore;
  rateLimiter: RateLimiter;
  /** 发短信要花钱，发之前确认是真人（本地开发不验证） */
  human: HumanVerifier;
  sendCode: VerificationCodeSender;
  /** 给验证码做 HMAC 的密钥，存储里只放摘要，Redis 泄露也拿不到验证码 */
  secret: string;
  /** 测试里可以固定验证码 */
  generateCode?: () => string;
}

const CODE_TTL_SECONDS = 5 * 60;
const MAX_ATTEMPTS = 5;

/** 同时满足才允许发送。数值偏保守，防短信轰炸和刷费用。 */
const PHONE_RULES: readonly (RateLimitRule & { name: string })[] = [
  { name: "60s", limit: 1, windowSeconds: 60 },
  { name: "1h", limit: 5, windowSeconds: 3600 },
  { name: "1d", limit: 10, windowSeconds: 86400 },
];
const IP_RULE: RateLimitRule = { limit: 20, windowSeconds: 3600 };

export interface SendCodeResult {
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export function createPhoneVerification(deps: PhoneVerificationDeps) {
  const generate = deps.generateCode ?? (() => String(randomInt(0, 1_000_000)).padStart(6, "0"));
  const digest = (phone: string, purpose: string, code: string) =>
    createHmac("sha256", deps.secret).update(`${purpose}:${phone}:${code}`).digest();
  const codeKey = (phone: string, purpose: string) => `identity:vcode:${purpose}:${phone}`;
  const attemptsKey = (phone: string, purpose: string) => `identity:vcode-attempts:${purpose}:${phone}`;

  async function limit(key: string, rule: RateLimitRule) {
    const r = await deps.rateLimiter.consume(key, rule);
    if (!r.allowed) {
      throw new AppError("rate_limited", "identity.code_rate_limited", "发送太频繁，请稍后再试", {
        retryAfterSeconds: r.retryAfterSeconds,
      });
    }
  }

  /**
   * 没带凭证或凭证不对，都把挑战交给浏览器：浏览器做完验证后带着凭证重试。
   * 放在限频之前，没通过人机验证的请求不占发送额度。
   */
  async function assertHuman(proof: HumanProof | undefined, client: ClientInfo) {
    const challenge = deps.human.challenge();
    if (!challenge) return;
    if (!proof) {
      throw new AppError("forbidden", "identity.human_check_required", "请先完成人机验证", { challenge });
    }
    if (!(await deps.human.verify(proof, client))) {
      throw new AppError("forbidden", "identity.human_check_failed", "人机验证没有通过，请重试", { challenge });
    }
  }

  return {
    async sendCode(
      phoneInput: string,
      purpose: VerificationPurpose,
      client: ClientInfo,
      proof?: HumanProof,
    ): Promise<SendCodeResult> {
      const phone = normalizePhone(phoneInput);
      await assertHuman(proof, client);
      await limit(`identity:sms-ip:${client.ip ?? "unknown"}`, IP_RULE);
      for (const rule of PHONE_RULES) await limit(`identity:sms-phone:${rule.name}:${phone}`, rule);

      const code = generate();
      await deps.store.set(codeKey(phone, purpose), digest(phone, purpose, code).toString("base64"), CODE_TTL_SECONDS);
      await deps.store.delete(attemptsKey(phone, purpose));
      try {
        await deps.sendCode(phone, code, CODE_TTL_SECONDS / 60);
      } catch (cause) {
        await deps.store.delete(codeKey(phone, purpose));
        throw new AppError("unavailable", "identity.code_send_failed", "验证码发送失败，请稍后再试", {
          cause: String(cause),
        });
      }
      return { expiresInSeconds: CODE_TTL_SECONDS, resendAfterSeconds: 60 };
    },

    /** 校验成功后验证码立即作废，返回规范化的手机号。 */
    async verifyCode(phoneInput: string, purpose: VerificationPurpose, code: string): Promise<{ phone: string }> {
      const phone = normalizePhone(phoneInput);
      const stored = await deps.store.get(codeKey(phone, purpose));
      if (!stored) throw new AppError("invalid", "identity.code_expired", "验证码已过期，请重新获取");

      const attempts = await deps.store.increment(attemptsKey(phone, purpose), CODE_TTL_SECONDS);
      if (attempts > MAX_ATTEMPTS) {
        await deps.store.delete(codeKey(phone, purpose));
        throw new AppError("rate_limited", "identity.code_too_many_attempts", "错误次数太多，请重新获取验证码");
      }

      const expected = Buffer.from(stored, "base64");
      const actual = digest(phone, purpose, code.trim());
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        throw new AppError("invalid", "identity.code_mismatch", "验证码不正确");
      }

      await deps.store.delete(codeKey(phone, purpose));
      await deps.store.delete(attemptsKey(phone, purpose));
      return { phone };
    },
  };
}

export type PhoneVerification = ReturnType<typeof createPhoneVerification>;
