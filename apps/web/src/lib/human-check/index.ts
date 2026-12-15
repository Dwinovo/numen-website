/**
 * 浏览器这边的人机验证。服务端要求验证时会在错误里给出挑战（provider + params），
 * 这里按 provider 选验证组件，做完返回凭证；流程代码不认识具体服务商。
 * 每家的组件一个文件（和 packages/infra/src/human-check/ 里的服务端实现一一对应），加一家只在这里登记。
 */
import type { HumanChallenge, HumanProof } from "@numen/kernel";
import { type ApiResult, postJson } from "../api";
import { solveAliyunCaptcha } from "./aliyun";
import { solveTencentCaptcha } from "./tencent";

/**
 * 把验证组件渲染进 mount（表单里给验证留的一块地方），做完返回凭证；组件加载或运行出错就抛错。
 * 取消由放 mount 的一方负责（返回 null），组件不用管。
 */
export type Solver = (params: Readonly<Record<string, string>>, mount: HTMLElement) => Promise<HumanProof | null>;

const SOLVERS: Record<string, Solver> = {
  tencent: solveTencentCaptcha,
  aliyun: solveAliyunCaptcha,
};

/** 给验证组件找个地方显示：拿到 mount 后运行 run，返回它的结果；用户取消返回 null。见 useHumanCheckSlot */
export type HumanCheckPresenter = (
  run: (mount: HTMLElement) => Promise<HumanProof | null>,
) => Promise<HumanProof | null>;

export async function solveHumanChallenge(
  challenge: HumanChallenge,
  present: HumanCheckPresenter,
): Promise<HumanProof | null> {
  const solve = SOLVERS[challenge.provider];
  if (!solve) throw new Error(`不认识的人机验证：${challenge.provider}`);
  return present((mount) => solve(challenge.params, mount));
}

/** 用户取消了验证（比如验证没做完就改了号码）：调用方一般不用当错误显示 */
export const HUMAN_CHECK_CANCELLED = "human_check_cancelled";

const HUMAN_CHECK_CODES = new Set(["identity.human_check_required", "identity.human_check_failed"]);

/**
 * 发一个可能要求人机验证的请求：服务端要求验证时，由 present 显示验证，做完带上凭证重发一次。
 * 用户取消、或验证组件加载失败，都返回对应的错误，不会无限重试。
 */
export async function postWithHumanCheck<T>(
  url: string,
  body: Record<string, unknown>,
  present: HumanCheckPresenter,
): Promise<ApiResult<T>> {
  const first = await postJson<T>(url, body);
  if (first.ok || !HUMAN_CHECK_CODES.has(first.error.code) || !first.error.challenge) return first;
  let proof: HumanProof | null;
  try {
    proof = await solveHumanChallenge(first.error.challenge, present);
  } catch {
    return { ok: false, error: { code: "human_check_unavailable", message: "人机验证加载失败，请刷新页面后重试" } };
  }
  if (!proof) return { ok: false, error: { code: HUMAN_CHECK_CANCELLED, message: "需要完成人机验证才能发送" } };
  return postJson<T>(url, { ...body, human: proof });
}
