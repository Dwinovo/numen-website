import type { HumanProof } from "@numen/kernel";

// ── 阿里云验证码 2.0（V3 架构）：https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js ──

interface AliyunCaptchaOptions {
  SceneId: string;
  mode: "popup" | "embed";
  element: string;
  button: string;
  success: (captchaVerifyParam: string) => void;
  fail?: (result: unknown) => void;
  getInstance?: (instance: { show(): void; hide(): void }) => void;
  onClose?: (reason: "userDismiss" | "verifyComplete") => void;
  onError?: (error: { code?: string; msg?: string }) => void;
  slideStyle?: { width: number; height: number };
  language?: string;
}

declare global {
  interface Window {
    AliyunCaptchaConfig?: { region: string; prefix: string };
    initAliyunCaptcha?: (options: AliyunCaptchaOptions) => void;
  }
}

const ALIYUN_SCRIPT = "https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js";
let aliyunScript: Promise<NonNullable<Window["initAliyunCaptcha"]>> | null = null;

/** 脚本只能加载一次；加载前要先放好全局配置（地域、身份标） */
function loadAliyunCaptcha(prefix: string, region: string) {
  aliyunScript ??= new Promise<NonNullable<Window["initAliyunCaptcha"]>>((resolve, reject) => {
    window.AliyunCaptchaConfig = { region, prefix };
    if (window.initAliyunCaptcha) return resolve(window.initAliyunCaptcha);
    const script = document.createElement("script");
    script.src = ALIYUN_SCRIPT;
    script.async = true;
    script.onload = () =>
      window.initAliyunCaptcha ? resolve(window.initAliyunCaptcha) : reject(new Error("no initAliyunCaptcha"));
    script.onerror = () => reject(new Error("AliyunCaptcha.js failed to load"));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    aliyunScript = null; // 下次再试
    throw error;
  });
  return aliyunScript;
}

/** 嵌入式：滑块直接画在 mount 里（弹出式会把自己的弹窗挂到 body 上，被模态弹窗挡住） */
export async function solveAliyunCaptcha(
  params: Readonly<Record<string, string>>,
  mount: HTMLElement,
): Promise<HumanProof | null> {
  const init = await loadAliyunCaptcha(params.prefix ?? "", params.region ?? "cn");
  // 组件按选择器找挂载点和触发按钮；嵌入式滑完就回调，按钮用不上，藏起来
  const id = `aliyun-captcha-${Date.now().toString(36)}`;
  mount.innerHTML = `<div id="${id}-element"></div><button id="${id}-button" type="button" hidden></button>`;
  return new Promise<HumanProof | null>((resolve, reject) => {
    init({
      SceneId: params.sceneId ?? "",
      mode: "embed",
      element: `#${id}-element`,
      button: `#${id}-button`,
      success: (captchaVerifyParam) => resolve({ captchaVerifyParam }),
      // 没通过时组件会自己换一道题，这里不结束
      fail: () => {},
      onError: (error) => reject(new Error(`aliyun captcha ${error.code ?? ""} ${error.msg ?? ""}`)),
      // 滑块固定 320 宽（设窄了组件仍按 320 画，会撑破外面的气泡）；气泡按内容定宽
      slideStyle: { width: 320, height: 40 },
      language: "cn",
    });
  });
}
