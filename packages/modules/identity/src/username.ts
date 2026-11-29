import { AppError } from "@numen/kernel";

/**
 * 用户名出现在网址里（/u/xxx、/skills/xxx/技能名），所以只允许小写字母、数字、- 和 _，
 * 3–20 位，首尾必须是字母或数字。大小写不敏感，统一存小写。
 */
const PATTERN = /^[a-z0-9](?:[a-z0-9_-]{1,18})[a-z0-9]$/;

/** 和站点路径、官方身份冲突的名字不给注册。 */
const RESERVED = new Set([
  "admin",
  "administrator",
  "api",
  "app",
  "auth",
  "about",
  "docs",
  "help",
  "login",
  "logout",
  "register",
  "signup",
  "signin",
  "settings",
  "account",
  "me",
  "u",
  "user",
  "users",
  "skills",
  "personas",
  "plugins",
  "search",
  "new",
  "upload",
  "official",
  "numen",
  "numenai",
  "system",
  "root",
  "support",
  "moderator",
  "staff",
  "null",
  "undefined",
]);

/** allowReserved：站点自己的系统账号（如 numen）可以用保留名 */
export function normalizeUsername(input: string, options: { allowReserved?: boolean } = {}): string {
  const name = input.trim().toLowerCase();
  if (!PATTERN.test(name) || /[-_]{2}/.test(name)) {
    throw new AppError(
      "invalid",
      "identity.username_invalid",
      "用户名需要 3–20 位，只能包含小写字母、数字、- 和 _，首尾必须是字母或数字",
    );
  }
  if (!options.allowReserved && RESERVED.has(name))
    throw new AppError("conflict", "identity.username_reserved", "这个用户名不能使用");
  return name;
}
