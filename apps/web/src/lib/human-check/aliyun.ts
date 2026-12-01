import type { HumanProof } from "@numen/kernel";

// ── 阿里云验证码 2.0（V3 架构）：https://o.alicdn.com/captcha-frontend/aliyunCaptcha/AliyunCaptcha.js ──

interface AliyunCaptchaOptions {
  SceneId: string;
  mode: "popup" | "embed";
  element: string;
  button: string;
  success: (captchaVerifyParam: string) => void;
  fail?: (result: unknown) => void;
  getInstance: (instance: { show(): void; hide(): void }) => void;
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

export async function solveAliyunCaptcha(params: Readonly<Record<string, string>>): Promise<HumanProof | null> {
  const init = await loadAliyunCaptcha(params.prefix ?? "", params.region ?? "cn");
  // 弹窗模式要一个挂载点和一个触发按钮；我们是请求被要求验证后才弹，所以按钮藏起来，直接调 show()
  const id = `aliyun-captcha-${Date.now().toString(36)}`;
  const host = document.createElement("div");
  host.innerHTML = `<div id="${id}-element"></div><button id="${id}-button" type="button" hidden></button>`;
  document.body.appendChild(host);
  return new Promise<HumanProof | null>((resolve, reject) => {
    let settled = false;
    const finish = (settle: () => void) => {
      if (settled) return;
      settled = true;
      settle();
      // 等弹窗自己的关闭动画结束再拿掉
      setTimeout(() => host.remove(), 1000);
    };
    init({
      SceneId: params.sceneId ?? "",
      mode: "popup",
      element: `#${id}-element`,
      button: `#${id}-button`,
      success: (captchaVerifyParam) => finish(() => resolve({ captchaVerifyParam })),
      // 没通过时组件里可以接着重试，这里不结束
      fail: () => {},
      getInstance: (instance) => instance.show(),
      onClose: (reason) => {
        if (reason === "userDismiss") finish(() => resolve(null));
      },
      onError: (error) => finish(() => reject(new Error(`aliyun captcha ${error.code ?? ""} ${error.msg ?? ""}`))),
      slideStyle: { width: 320, height: 40 },
      language: "cn",
    });
  });
}
