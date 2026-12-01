import * as aliyunCaptcha from "@alicloud/captcha20230305";
import { $OpenApiUtil } from "@alicloud/openapi-core";
import type { HumanChallenge, HumanProof, HumanVerifier } from "@numen/kernel";

// SDK 是 CommonJS，客户端类挂在 exports.default 上：Node 原生 ESM 里 default 是整个 exports，打包器（Next）里 default 就是类
const AliyunCaptchaClient = ((aliyunCaptcha.default as unknown as { default?: typeof aliyunCaptcha.default }).default ??
  aliyunCaptcha.default) as typeof aliyunCaptcha.default;

/** 校验接口只用到这一个方法；测试里换成假的 */
export type AliyunCaptchaApi = Pick<InstanceType<typeof AliyunCaptchaClient>, "verifyIntelligentCaptcha">;

export interface AliyunCaptchaConfig {
  accessKeyId: string;
  accessKeySecret: string;
  /** 控制台「场景管理」里的场景 ID */
  sceneId: string;
  /** 控制台「概览」里的身份标 */
  prefix: string;
  api?: AliyunCaptchaApi;
  /** 阿里云校验接口不可用、按官方建议放行时调用（记日志） */
  onUnavailable?: (error: unknown) => void;
}

/**
 * 阿里云验证码 2.0（V3 架构，中国内地）。浏览器用身份标和场景 ID 弹出验证，做完得到 captchaVerifyParam；
 * 这里原样交给 VerifyIntelligentCaptcha，场景 ID 由服务端指定（防止前端换场景），VerifyResult 为 true 才算通过。
 * 按官方建议：接口超时、5xx 这类阿里云自己不可用的情况放行，接口正常返回不通过的一律拦下。
 */
export class AliyunHumanVerifier implements HumanVerifier {
  private readonly api: AliyunCaptchaApi;

  constructor(private readonly config: AliyunCaptchaConfig) {
    this.api =
      config.api ??
      new AliyunCaptchaClient(
        new $OpenApiUtil.Config({
          accessKeyId: config.accessKeyId,
          accessKeySecret: config.accessKeySecret,
          endpoint: "captcha.cn-shanghai.aliyuncs.com",
          connectTimeout: 3000,
          readTimeout: 5000,
        }),
      );
  }

  challenge(): HumanChallenge {
    return { provider: "aliyun", params: { sceneId: this.config.sceneId, prefix: this.config.prefix, region: "cn" } };
  }

  async verify(proof: HumanProof) {
    const { captchaVerifyParam } = proof;
    if (!captchaVerifyParam) return false;
    try {
      const res = await this.api.verifyIntelligentCaptcha(
        new aliyunCaptcha.VerifyIntelligentCaptchaRequest({ captchaVerifyParam, sceneId: this.config.sceneId }),
      );
      return res.body?.result?.verifyResult === true;
    } catch (error) {
      if (!aliyunUnavailable(error)) throw error;
      (this.config.onUnavailable ?? ((e) => console.warn("[human-check:aliyun] 校验接口不可用，按官方建议放行", e)))(
        error,
      );
      return true;
    }
  }
}

/** 网络错误、超时（没有 HTTP 状态码）或阿里云 5xx；4xx（密钥、权限、欠费、参数）不算，要报错 */
function aliyunUnavailable(error: unknown) {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === "number" ? status >= 500 : error instanceof Error;
}
