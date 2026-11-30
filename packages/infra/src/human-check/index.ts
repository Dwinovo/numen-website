import { createCipheriv, randomBytes } from "node:crypto";
import type { ClientInfo, HumanChallenge, HumanProof, HumanVerifier } from "@numen/kernel";
import * as tencentcloud from "tencentcloud-sdk-nodejs-captcha";

/** 本地开发：不验证，也不让浏览器加载任何验证组件 */
export class NoHumanVerifier implements HumanVerifier {
  challenge() {
    return null;
  }
  async verify() {
    return true;
  }
}

export interface TencentCaptchaConfig {
  secretId: string;
  secretKey: string;
  appId: string;
  appSecretKey: string;
  clock?: () => Date;
}

/** 加密校验串的有效期：浏览器拿到挑战后这么久内要弹出验证 */
const AID_ENCRYPTED_TTL_SECONDS = 600;

/**
 * 腾讯云验证码（天御）。浏览器用 appId 弹出验证，做完得到 ticket 和 randstr；
 * 这里拿它们连同访客 IP 去腾讯核对，CaptchaCode 为 1 才算通过。
 *
 * 控制台开了「CaptchaAppId 强制校验」，浏览器还必须带上服务端生成的加密校验串（aidEncrypted），
 * 防止别人拿走 appId 去别处用、刷我们的额度。算法见腾讯云文档「CaptchaAppid 鉴权升级指引」：
 * 明文 `appId&秒级时间戳&有效秒数`，AES-256-CBC（PKCS7），密钥是 AppSecretKey 循环补足 32 字节，
 * 输出 Base64(随机 16 字节 IV + 密文)。
 */
export class TencentHumanVerifier implements HumanVerifier {
  private readonly client: InstanceType<typeof tencentcloud.captcha.v20190722.Client>;
  private readonly aidKey: Buffer;
  private readonly now: () => Date;

  constructor(private readonly config: TencentCaptchaConfig) {
    this.client = new tencentcloud.captcha.v20190722.Client({
      credential: { secretId: config.secretId, secretKey: config.secretKey },
      profile: { httpProfile: { reqTimeout: 10 } },
    });
    const raw = Buffer.from(config.appSecretKey, "utf8");
    this.aidKey =
      raw.length >= 32 ? raw.subarray(0, 32) : Buffer.from(Array.from({ length: 32 }, (_, i) => raw[i % raw.length]!));
    this.now = config.clock ?? (() => new Date());
  }

  challenge(): HumanChallenge {
    return {
      provider: "tencent",
      params: { appId: this.config.appId, aidEncrypted: this.aidEncrypted(), aidEncryptedType: "cbc" },
    };
  }

  /** 每次出题都新生成：里面带着时间戳，过期就不能用了 */
  aidEncrypted(iv: Buffer = randomBytes(16)): string {
    const seconds = Math.floor(this.now().getTime() / 1000);
    const plaintext = `${this.config.appId}&${seconds}&${AID_ENCRYPTED_TTL_SECONDS}`;
    const cipher = createCipheriv("aes-256-cbc", this.aidKey, iv);
    return Buffer.concat([iv, cipher.update(plaintext, "utf8"), cipher.final()]).toString("base64");
  }

  async verify(proof: HumanProof, client: ClientInfo) {
    const { ticket, randstr } = proof;
    if (!ticket || !randstr || !client.ip) return false;
    const res = await this.client.DescribeCaptchaResult({
      CaptchaType: 9,
      Ticket: ticket,
      Randstr: randstr,
      UserIp: client.ip,
      CaptchaAppId: Number(this.config.appId),
      AppSecretKey: this.config.appSecretKey,
    });
    return res.CaptchaCode === 1;
  }
}
