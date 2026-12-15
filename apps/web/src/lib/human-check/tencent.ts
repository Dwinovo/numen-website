import type { HumanProof } from "@numen/kernel";

// ── 腾讯云验证码（天御）：https://turing.captcha.qcloud.com/TCaptcha.js ──

interface TencentCaptchaResult {
  ret: number;
  ticket?: string;
  randstr?: string;
  errorCode?: number;
}
type TencentCaptchaCtor = new (
  appId: string,
  callback: (res: TencentCaptchaResult) => void,
  options?: Record<string, unknown>,
) => { show(): void };

declare global {
  interface Window {
    TencentCaptcha?: TencentCaptchaCtor;
  }
}

const TENCENT_SCRIPT = "https://turing.captcha.qcloud.com/TCaptcha.js";
let tencentScript: Promise<TencentCaptchaCtor> | null = null;

function loadTencentCaptcha(): Promise<TencentCaptchaCtor> {
  tencentScript ??= new Promise<TencentCaptchaCtor>((resolve, reject) => {
    if (window.TencentCaptcha) return resolve(window.TencentCaptcha);
    const script = document.createElement("script");
    script.src = TENCENT_SCRIPT;
    script.async = true;
    script.onload = () =>
      window.TencentCaptcha ? resolve(window.TencentCaptcha) : reject(new Error("no TencentCaptcha"));
    script.onerror = () => reject(new Error("TCaptcha.js failed to load"));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    tencentScript = null; // 下次再试
    throw error;
  });
  return tencentScript;
}

/**
 * 腾讯云验证码自己弹窗，挂在 body 上，不用 mount：从模态弹窗里发起时会被挡住。
 * 现在线上用的是阿里云（ADR identity 0002），换回腾讯云前要先改成嵌进 mount。
 */
export async function solveTencentCaptcha(params: Readonly<Record<string, string>>): Promise<HumanProof | null> {
  const TencentCaptcha = await loadTencentCaptcha();
  return new Promise((resolve, reject) => {
    const captcha = new TencentCaptcha(
      params.appId ?? "",
      (res) => {
        if (res.ret === 0 && res.ticket && res.randstr && !res.errorCode) {
          resolve({ ticket: res.ticket, randstr: res.randstr });
        } else if (res.ret === 2) {
          resolve(null);
        } else {
          reject(new Error(`captcha error ${res.errorCode ?? res.ret}`));
        }
      },
      {
        userLanguage: "zh-cn",
        // 控制台开了 CaptchaAppId 强制校验时，服务端会给出加密校验串
        ...(params.aidEncrypted
          ? { aidEncrypted: params.aidEncrypted, aidEncryptedType: params.aidEncryptedType }
          : {}),
      },
    );
    captcha.show();
  });
}
