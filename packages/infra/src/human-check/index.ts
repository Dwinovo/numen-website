import type { ClientInfo, HumanChallenge, HumanProof, HumanVerifier } from "@numen/kernel";
import * as tencentcloud from "tencentcloud-sdk-nodejs-captcha";

/** 本地开发：不验证，也不让浏览器加载任何验证组件 */
export class NoHumanVerifier implements HumanVerifier {
  readonly challenge = null;
  async verify() {
    return true;
  }
}

export interface TencentCaptchaConfig {
  secretId: string;
  secretKey: string;
  appId: string;
  appSecretKey: string;
}

/**
 * 腾讯云验证码（天御）。浏览器用 appId 弹出验证，做完得到 ticket 和 randstr；
 * 这里拿它们连同访客 IP 去腾讯核对，CaptchaCode 为 1 才算通过。
 */
export class TencentHumanVerifier implements HumanVerifier {
  readonly challenge: HumanChallenge;
  private readonly client: InstanceType<typeof tencentcloud.captcha.v20190722.Client>;

  constructor(private readonly config: TencentCaptchaConfig) {
    this.challenge = { provider: "tencent", params: { appId: config.appId } };
    this.client = new tencentcloud.captcha.v20190722.Client({
      credential: { secretId: config.secretId, secretKey: config.secretKey },
      profile: { httpProfile: { reqTimeout: 10 } },
    });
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
