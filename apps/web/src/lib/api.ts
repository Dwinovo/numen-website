import type { Problem } from "@numen/catalog/rules";
import type { HumanChallenge } from "@numen/kernel";

/** 调用站内 JSON 接口。失败时把服务端的 { error: { code, message } } 或 Better Auth 的 { code, message } 统一成 ApiError。 */
export interface ApiError {
  code: string;
  message: string;
  retryAfterSeconds?: number;
  /** 内容检查不通过时的全部问题（发布），每条标着是哪一项 */
  problems?: Problem[];
  /** 服务端要求人机验证时给出的挑战（见 human-check.ts） */
  challenge?: HumanChallenge;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  return post<T>(url, { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

/** 带文件的表单（multipart），浏览器自己设置 Content-Type */
export function postForm<T>(url: string, form: FormData): Promise<ApiResult<T>> {
  return post<T>(url, { body: form });
}

async function post<T>(url: string, init: RequestInit): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", ...init });
  } catch {
    return { ok: false, error: { code: "network", message: "网络连接失败，请稍后再试" } };
  }
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok) return { ok: true, data: json as T };
  return { ok: false, error: toApiError(res, json) };
}

export function toApiError(res: Response, json: Record<string, unknown> | null): ApiError {
  const inner = (json?.error ?? json) as {
    code?: string;
    message?: string;
    details?: { retryAfterSeconds?: number; problems?: unknown; challenge?: HumanChallenge };
  };
  const retry = Number(res.headers.get("Retry-After")) || inner?.details?.retryAfterSeconds;
  const problems = inner?.details?.problems;
  return {
    code: inner?.code ?? `http_${res.status}`,
    message:
      authMessage(inner?.code) ??
      inner?.message ??
      (res.status === 429 ? "操作太频繁，请稍后再试" : "出错了，请稍后再试"),
    ...(retry ? { retryAfterSeconds: retry } : {}),
    ...(Array.isArray(problems) ? { problems: problems.filter(isProblem) } : {}),
    ...(inner?.details?.challenge ? { challenge: inner.details.challenge } : {}),
  };
}

const isProblem = (value: unknown): value is Problem =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as Problem).field === "string" &&
  typeof (value as Problem).message === "string";

/** Better Auth 的错误码是英文，这里翻成中文。 */
function authMessage(code: string | undefined): string | undefined {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "邮箱或密码不正确";
    case "INVALID_TOKEN":
      return "链接无效或已过期，请重新申请";
    case "PASSWORD_TOO_SHORT":
      return "密码至少 8 位";
    case "PASSWORD_TOO_LONG":
      return "密码最多 72 位";
    case "ACCOUNT_BANNED":
      return "账号已被封禁";
    case "ACCOUNT_INCOMPLETE":
      return "账号注册未完成，请重新注册";
    default:
      return undefined;
  }
}
