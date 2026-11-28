import "server-only";
import { AppError, type ErrorKind, isAppError } from "@numen/kernel";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { container } from "./container";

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
  const value = request.headers.get(container().env.CLIENT_IP_HEADER);
  return value?.split(",")[0]?.trim() || "unknown";
}

/**
 * 自己写的修改类接口（注册、发验证码）只接受本站页面发来的请求。
 * 浏览器发 POST 一定带 Origin；挡住别的网站用表单偷偷提交（比如借访客的 IP 刷短信）。
 * Better Auth 的接口它自己会检查。
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (origin !== new URL(container().env.SITE_URL).origin) {
    throw new AppError("forbidden", "request.cross_origin", "请求来源不正确");
  }
}
