import "server-only";
import { type ErrorKind, isAppError } from "@numen/kernel";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

const STATUS: Record<ErrorKind, number> = {
  invalid: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  unavailable: 503,
};

/** 把模块抛出的错误转成统一的 JSON 响应：{ error: { code, message, details } } */
export function errorResponse(error: unknown): NextResponse {
  if (isAppError(error)) {
    const headers: Record<string, string> = {};
    const retry = error.details?.retryAfterSeconds;
    if (typeof retry === "number") headers["Retry-After"] = String(retry);
    const { cause: _hidden, ...details } = error.details ?? {};
    return NextResponse.json(
      { error: { code: error.code, message: error.message, details } },
      { status: STATUS[error.kind], headers },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "request.invalid", message: "请求参数不正确", details: { issues: error.issues } } },
      { status: 400 },
    );
  }
  console.error(error);
  return NextResponse.json({ error: { code: "internal", message: "服务器出错了" } }, { status: 500 });
}

/**
 * 客户端真实 IP。只在请求经过我们自己的代理（EdgeOne → Caddy）时才可信，
 * 读哪个请求头由 CLIENT_IP_HEADER 配置，默认取 X-Forwarded-For 的第一个地址。
 */
export function clientIp(request: Request): string {
  const header = process.env.CLIENT_IP_HEADER ?? "x-forwarded-for";
  const value = request.headers.get(header);
  return value?.split(",")[0]?.trim() || "unknown";
}
