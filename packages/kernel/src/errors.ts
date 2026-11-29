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

/**
 * 用全局注册的 Symbol 打标记，而不是只靠 instanceof：Next.js 会把同一个包打进不同的产物层
 * （页面、接口），同一个错误在另一层里不是「同一个类」的实例，instanceof 会判断失败。
 */
const BRAND = Symbol.for("numen.AppError");

export class AppError extends Error {
  readonly [BRAND] = true;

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

export const isAppError = (e: unknown): e is AppError =>
  typeof e === "object" && e !== null && (e as Record<symbol, unknown>)[BRAND] === true;
