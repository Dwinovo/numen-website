/**
 * 业务错误。模块只抛 AppError，接口层按 kind 映射成 HTTP 状态码，
 * 这样模块不需要知道自己被挂在 HTTP、队列还是别的什么后面。
 */
export type ErrorKind =
  | "invalid" // 输入不合法
  | "unauthorized" // 没登录
  | "forbidden" // 没权限
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "unavailable"; // 依赖的外部服务不可用

export class AppError extends Error {
  constructor(
    readonly kind: ErrorKind,
    /** 稳定的机器可读代码，如 `identity.code_expired`，前端用它查文案 */
    readonly code: string,
    message?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "AppError";
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;
