/**
 * 浏览器这边的人机验证。服务端要求验证时会在错误里给出挑战（provider + params），
 * 这里按 provider 选验证组件，做完返回凭证；流程代码不认识具体服务商，换服务商只在这里加一个实现。
 */
import type { HumanChallenge, HumanProof } from "@numen/kernel";
import { type ApiResult, postJson } from "./api";

/** 用户关掉了验证窗口返回 null；组件加载或运行出错就抛错 */
type Solver = (params: Readonly<Record<string, string>>) => Promise<HumanProof | null>;

const SOLVERS: Record<string, Solver> = {
  tencent: solveTencentCaptcha,
};

export async function solveHumanChallenge(challenge: HumanChallenge): Promise<HumanProof | null> {
  const solve = SOLVERS[challenge.provider];
  if (!solve) throw new Error(`不认识的人机验证：${challenge.provider}`);
  return solve(challenge.params);
}

const HUMAN_CHECK_CODES = new Set(["identity.human_check_required", "identity.human_check_failed"]);

/**
 * 发一个可能要求人机验证的请求：服务端要求验证时，弹出验证，做完带上凭证重发一次。
 * 用户关掉验证窗口、或验证组件加载失败，都返回对应的错误，不会无限重试。
 */
export async function postWithHumanCheck<T>(url: string, body: Record<string, unknown>): Promise<ApiResult<T>> {
  const first = await postJson<T>(url, body);
  if (first.ok || !HUMAN_CHECK_CODES.has(first.error.code) || !first.error.challenge) return first;
  let proof: HumanProof | null;
  try {
    proof = await solveHumanChallenge(first.error.challenge);
  } catch {
    return { ok: false, error: { code: "human_check_unavailable", message: "人机验证加载失败，请刷新页面后重试" } };
  }
  if (!proof) return { ok: false, error: { code: "human_check_cancelled", message: "需要完成人机验证才能发送" } };
  return postJson<T>(url, { ...body, human: proof });
}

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

async function solveTencentCaptcha(params: Readonly<Record<string, string>>): Promise<HumanProof | null> {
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
