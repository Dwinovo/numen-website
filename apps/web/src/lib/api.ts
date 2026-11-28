/** 调用站内 JSON 接口。失败时把服务端的 { error: { code, message } } 或 Better Auth 的 { code, message } 统一成 ApiError。 */
export interface ApiError {
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export async function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: { code: "network", message: "网络连接失败，请稍后再试" } };
  }
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (res.ok) return { ok: true, data: json as T };
  return { ok: false, error: toApiError(res, json) };
}

export function toApiError(res: Response, json: Record<string, unknown> | null): ApiError {
  const inner = (json?.error ?? json) as { code?: string; message?: string; details?: { retryAfterSeconds?: number } };
  const retry = Number(res.headers.get("Retry-After")) || inner?.details?.retryAfterSeconds;
  return {
    code: inner?.code ?? `http_${res.status}`,
    message:
      authMessage(inner?.code) ??
      inner?.message ??
      (res.status === 429 ? "操作太频繁，请稍后再试" : "出错了，请稍后再试"),
    ...(retry ? { retryAfterSeconds: retry } : {}),
  };
}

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
