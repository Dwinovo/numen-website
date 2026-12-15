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
import { type ContactChannel, normalizeContact } from "./contact";

/** 验证码用在哪：不同用途的验证码互不通用。 */
export const VERIFICATION_PURPOSES = ["register", "login", "change_phone", "reset_password"] as const;
export type VerificationPurpose = (typeof VERIFICATION_PURPOSES)[number];

/** 要送出去的一条验证码。带上用途，发送方可以按用途选文案（短信模板写明了是登录、找回密码还是换绑） */
export interface VerificationCodeDelivery {
  /** 规范化后的地址 */
  target: string;
  code: string;
  ttlMinutes: number;
  purpose: VerificationPurpose;
}

/**
 * 把验证码送到用户手里（发到手机号、发到邮箱……）。identity 只关心「送到」，不关心走哪家服务商，
 * 由组装入口接到 notification 模块上，每种联系方式一个。
 */
export type VerificationCodeSender = (delivery: VerificationCodeDelivery) => Promise<void>;

export interface VerificationCodesDeps {
  store: TtlStore;
  rateLimiter: RateLimiter;
  /** 发验证码要花钱、也可能被拿来骚扰别人，发之前确认是真人（本地开发不验证） */
  human: HumanVerifier;
  /** 每种联系方式的发送方式 */
  senders: Record<ContactChannel, VerificationCodeSender>;
  /** 给验证码做 HMAC 的密钥，存储里只放摘要，Redis 泄露也拿不到验证码 */
  secret: string;
  /** 测试里可以固定验证码 */
  generateCode?: () => string;
}

const CODE_TTL_SECONDS = 5 * 60;
const MAX_ATTEMPTS = 5;
/** 和下面同一地址 60 秒 1 次的限频一致 */
const RESEND_AFTER_SECONDS = 60;

/** 同一个收件地址同时满足才允许发送。数值偏保守，防轰炸和刷费用。 */
const TARGET_RULES: readonly (RateLimitRule & { name: string })[] = [
  { name: "60s", limit: 1, windowSeconds: RESEND_AFTER_SECONDS },
  { name: "1h", limit: 5, windowSeconds: 3600 },
  { name: "1d", limit: 10, windowSeconds: 86400 },
];
/** 同一个 IP 一小时内（所有联系方式合计） */
const IP_RULE: RateLimitRule = { limit: 20, windowSeconds: 3600 };

export interface SendCodeResult {
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

/**
 * 验证码：发到账号的某种联系方式（手机号、邮箱），核对一次后作废。
 * 规则对每种联系方式都一样（有效期、错几次作废、按地址和 IP 限频、发之前人机验证）；不同的只有地址怎么规范化、怎么发出去。
 */
export function createVerificationCodes(deps: VerificationCodesDeps) {
  const generate = deps.generateCode ?? (() => String(randomInt(0, 1_000_000)).padStart(6, "0"));
  const digest = (key: string, code: string) => createHmac("sha256", deps.secret).update(`${key}:${code}`).digest();
  // 同一个地址、不同用途的验证码分开存；不同联系方式的地址不会重复，但也分开，键看得出是哪种
  const scope = (channel: ContactChannel, target: string, purpose: VerificationPurpose) =>
    `${channel}:${purpose}:${target}`;
  const codeKey = (s: string) => `identity:vcode:${s}`;
  const attemptsKey = (s: string) => `identity:vcode-attempts:${s}`;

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
      channel: ContactChannel,
      targetInput: string,
      purpose: VerificationPurpose,
      client: ClientInfo,
      proof?: HumanProof,
    ): Promise<SendCodeResult> {
      const target = normalizeContact[channel](targetInput);
      await assertHuman(proof, client);
      await limit(`identity:code-ip:${client.ip ?? "unknown"}`, IP_RULE);
      for (const rule of TARGET_RULES) await limit(`identity:code-${channel}:${rule.name}:${target}`, rule);

      const s = scope(channel, target, purpose);
      const code = generate();
      await deps.store.set(codeKey(s), digest(s, code).toString("base64"), CODE_TTL_SECONDS);
      await deps.store.delete(attemptsKey(s));
      try {
        await deps.senders[channel]({ target, code, ttlMinutes: CODE_TTL_SECONDS / 60, purpose });
      } catch (cause) {
        await deps.store.delete(codeKey(s));
        // 这次已经占了这个地址 60 秒内的发送次数，告诉前端等多久，免得马上重试又碰上「发送太频繁」
        throw new AppError("unavailable", "identity.code_send_failed", "验证码发送失败，请稍后再试", {
          cause: String(cause),
          retryAfterSeconds: RESEND_AFTER_SECONDS,
        });
      }
      return { expiresInSeconds: CODE_TTL_SECONDS, resendAfterSeconds: RESEND_AFTER_SECONDS };
    },

    /** 校验成功后验证码立即作废，返回规范化的地址。 */
    async verifyCode(
      channel: ContactChannel,
      targetInput: string,
      purpose: VerificationPurpose,
      code: string,
    ): Promise<{ target: string }> {
      const target = normalizeContact[channel](targetInput);
      const s = scope(channel, target, purpose);
      const stored = await deps.store.get(codeKey(s));
      if (!stored) throw new AppError("invalid", "identity.code_expired", "验证码已过期，请重新获取");

      const attempts = await deps.store.increment(attemptsKey(s), CODE_TTL_SECONDS);
      if (attempts > MAX_ATTEMPTS) {
        await deps.store.delete(codeKey(s));
        throw new AppError("rate_limited", "identity.code_too_many_attempts", "错误次数太多，请重新获取验证码");
      }

      const expected = Buffer.from(stored, "base64");
      const actual = digest(s, code.trim());
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        throw new AppError("invalid", "identity.code_mismatch", "验证码不正确");
      }

      await deps.store.delete(codeKey(s));
      await deps.store.delete(attemptsKey(s));
      return { target };
    },
  };
}

export type VerificationCodes = ReturnType<typeof createVerificationCodes>;
