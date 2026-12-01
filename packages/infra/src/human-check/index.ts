import type { HumanVerifier } from "@numen/kernel";

/**
 * 人机验证的各家实现，每家一个文件，都实现 kernel 的 HumanVerifier。
 * 加一家：在这里加一个文件，在 infra/src/index.ts 的 createHumanVerifier 里登记，浏览器那边在 apps/web/src/lib/human-check/ 加对应的组件。
 */

/** 本地开发：不验证，也不让浏览器加载任何验证组件 */
export class NoHumanVerifier implements HumanVerifier {
  challenge() {
    return null;
  }
  async verify() {
    return true;
  }
}

export { type AliyunCaptchaApi, type AliyunCaptchaConfig, AliyunHumanVerifier } from "./aliyun";
export { type TencentCaptchaConfig, TencentHumanVerifier } from "./tencent";
