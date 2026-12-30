import "server-only";
import { createHash } from "node:crypto";
import type { Viewer } from "@numen/identity";
import {
  type Actor,
  AppError,
  type CiCaller,
  type ClientInfo,
  clientFromHeaders,
  type ErrorKind,
  isAppError,
} from "@numen/kernel";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { container } from "./container";

export const STATUS: Record<ErrorKind, number> = {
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
    const { cause, ...details } = error.details ?? {};
    // cause 是给我们自己看的（比如短信服务商返回的错误码），不发给浏览器，记进服务端日志
    if (cause !== undefined) console.error(`[${error.code}]`, cause);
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
 * 发起请求的客户端（IP、源端口、浏览器标识）。只在请求经过我们自己的代理（EdgeOne → Caddy）时才可信，
 * 读哪些请求头由 CLIENT_IP_HEADER、CLIENT_PORT_HEADER 配置。
 */
export function requestClient(request: Request): ClientInfo {
  return clientFromHeaders(request.headers, container().clientHeaders);
}

/** 访客指纹：IP 的摘要，只用来按天去重计数（下载、访客），不存原值 */
export function visitorFingerprint(request: Request): string {
  return createHash("sha256")
    .update(requestClient(request).ip ?? "unknown")
    .digest("hex")
    .slice(0, 24);
}

/** 下载一个文件：有 CDN 地址就跳过去，没有（本地开发）就把内容发回去 */
export function downloadResponse(
  target:
    | { type: "redirect"; url: string }
    | { type: "inline"; fileName: string; body: Uint8Array; contentType: string }
    | null,
): Response {
  if (!target) return NextResponse.json({ error: { code: "not_found", message: "没有这个文件" } }, { status: 404 });
  if (target.type === "redirect") return NextResponse.redirect(target.url, 302);
  // RFC 8187 的 attr-char 不包含 encodeURIComponent 会留下的单引号、星号和括号。
  const encoded = encodeURIComponent(target.fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return new Response(Buffer.from(target.body), {
    headers: {
      "Content-Type": target.contentType,
      "Content-Disposition": `attachment; filename*=UTF-8''${encoded}`,
      "Cache-Control": "private, no-store",
    },
  });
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

/**
 * 登录用户发起的修改类接口共用的外壳：检查来源、取当前用户、把错误转成统一的 JSON。
 * handler 只做参数解析和调用模块；权限由模块自己检查。返回值原样作为 JSON 响应（没有就是 { ok: true }）；
 * 要带 Cookie 的（改密码后换新的登录 Cookie）用 jsonWithCookies 自己组好响应返回。
 */
export function mutation<P = Record<string, never>>(
  handler: (ctx: { request: Request; params: P; viewer: Viewer; actor: Actor }) => Promise<unknown>,
) {
  return async (request: Request, { params }: { params: Promise<P> }): Promise<NextResponse> => {
    try {
      assertSameOrigin(request);
      const viewer = await container().identity.accounts.viewer(request.headers);
      if (!viewer) throw new AppError("unauthorized", "request.unauthorized", "请先登录");
      const actor: Actor = { userId: viewer.userId, client: requestClient(request) };
      const result = await handler({ request, params: await params, viewer, actor });
      if (result instanceof NextResponse) return result;
      return NextResponse.json(result ?? { ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/**
 * CI 流水线（模组仓库的发版工作流）调用的接口共用的外壳：从 Authorization: Bearer 取它的短期令牌，
 * 交给 releasePublisher 核对是不是允许的仓库和工作流，再把错误转成统一的 JSON。不看 Cookie，也不查来源页面。
 * handler 返回 NextResponse 就原样返回，否则作为 JSON
 */
export function ciEndpoint(handler: (ctx: { request: Request; caller: CiCaller; actor: Actor }) => Promise<unknown>) {
  return async (request: Request): Promise<NextResponse> => {
    try {
      const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token)
        throw new AppError("unauthorized", "ci.token_missing", "缺少凭证（Authorization: Bearer <OIDC 令牌>）");
      const caller = await container().releasePublisher.verify(token);
      if (!caller) throw new AppError("forbidden", "ci.token_rejected", "凭证无效、过期，或者不是允许的仓库和工作流");
      const actor: Actor = { userId: null, client: requestClient(request) };
      const result = await handler({ request, caller, actor });
      if (result instanceof NextResponse) return result;
      return NextResponse.json(result ?? { ok: true }, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** JSON 响应，并把模块给的 Set-Cookie（如登录 Cookie）原样带回浏览器 */
export function jsonWithCookies(body: unknown, cookies: Headers, init?: ResponseInit): NextResponse {
  const response = NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store" } });
  for (const cookie of cookies.getSetCookie()) response.headers.append("Set-Cookie", cookie);
  return response;
}

/** 公开的纯文本（llms.txt 这类）：对所有人一样，允许 CDN 缓存一小时 */
export function textResponse(text: string): Response {
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
