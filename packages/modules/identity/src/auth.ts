import type { Db } from "@numen/db-kit";
import { type ClientHeaderNames, clientFromHeaders, newId, systemClock, type TtlStore } from "@numen/kernel";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { authTables, profile } from "./db/schema";
import { emitIdentity } from "./emit";

/** 邮件里的一次性链接：完整网址，以及其中的令牌（服务商模板只填令牌） */
export interface EmailLink {
  url: string;
  token: string;
}

export interface AuthDeps {
  db: Db;
  /** 会话和限流计数放这里（Redis） */
  store: TtlStore;
  /** 签名 Cookie 和令牌的密钥，至少 32 字符 */
  secret: string;
  /** 站点地址，如 https://numenai.cn */
  siteUrl: string;
  /** 读取客户端 IP、端口的请求头，必须是我们自己的代理设置、会覆盖客户端传入值的那些 */
  clientHeaders: ClientHeaderNames;
  secureCookies: boolean;
  sendPasswordResetLink: (email: string, link: EmailLink, ttlMinutes: number) => Promise<void>;
  sendEmailVerificationLink: (email: string, link: EmailLink) => Promise<void>;
}

export const RESET_PASSWORD_TTL_MINUTES = 30;
const DAY = 86400;

/**
 * Better Auth 负责密码、会话、Cookie、CSRF 防护和找回密码。
 * 公开的注册接口关掉了：注册必须验证手机号，统一走 identity 的 register 用例。
 */
export function createAuth(deps: AuthDeps) {
  return betterAuth({
    appName: "言出法随 Numen",
    baseURL: deps.siteUrl,
    basePath: "/api/auth",
    secret: deps.secret,
    trustedOrigins: [deps.siteUrl],
    telemetry: { enabled: false },
    database: drizzleAdapter(deps.db, { provider: "pg", schema: authTables, transaction: true }),
    secondaryStorage: {
      get: (key) => deps.store.get(`auth:${key}`),
      getAndDelete: (key) => deps.store.getAndDelete(`auth:${key}`),
      increment: (key, ttl) => deps.store.increment(`auth:${key}`, ttl),
      set: (key, value, ttl) => deps.store.set(`auth:${key}`, value, ttl),
      delete: (key) => deps.store.delete(`auth:${key}`),
    },
    // 不对外开放的接口：注册走手机号验证；用户名和昵称由 identity 自己管
    disabledPaths: ["/sign-up/email", "/update-user", "/delete-user", "/change-email"],
    emailAndPassword: {
      enabled: true,
      // 注册后由 register 用例写好资料再登录，避免出现「有会话没资料」的账号
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 72,
      resetPasswordTokenExpiresIn: RESET_PASSWORD_TTL_MINUTES * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        const url = `${deps.siteUrl}/reset-password?token=${encodeURIComponent(token)}`;
        await deps.sendPasswordResetLink(user.email, { url, token }, RESET_PASSWORD_TTL_MINUTES);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url, token }) => {
        await deps.sendEmailVerificationLink(user.email, { url, token });
      },
    },
    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
      // 会话在 Redis 里查，数据库里也留一份，后台能看「在哪些设备登录过」、能逐个撤销
      storeSessionInDatabase: true,
    },
    rateLimit: {
      enabled: true,
      storage: "secondary-storage",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 3600, max: 5 },
        "/reset-password": { window: 600, max: 10 },
        "/send-verification-email": { window: 3600, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: "numen",
      useSecureCookies: deps.secureCookies,
      ipAddress: { ipAddressHeaders: [deps.clientHeaders.ip] },
      database: { generateId: () => newId() },
    },
    databaseHooks: {
      session: {
        create: {
          // 被封禁、注册没走完（没有资料）、系统账号都不能登录
          before: async (session) => {
            const [p] = await deps.db
              .select({ bannedAt: profile.bannedAt, kind: profile.kind })
              .from(profile)
              .where(eq(profile.userId, session.userId));
            if (!p) throw new APIError("FORBIDDEN", { code: "ACCOUNT_INCOMPLETE", message: "账号注册未完成" });
            if (p.kind === "system")
              throw new APIError("FORBIDDEN", { code: "SYSTEM_ACCOUNT", message: "系统账号不能登录" });
            if (p.bannedAt) throw new APIError("FORBIDDEN", { code: "ACCOUNT_BANNED", message: "账号已被封禁" });
          },
          // 登录写进操作日志（合规要求记录登录 IP、端口、浏览器）。会话里存的 IPv6 只到 /64 网段，日志要完整地址，从请求头取
          after: async (session, context) => {
            const headers = context?.headers ?? context?.request?.headers;
            const client = headers
              ? clientFromHeaders(headers, deps.clientHeaders)
              : { ip: session.ipAddress ?? null, port: null, userAgent: session.userAgent ?? null };
            await emitIdentity(
              deps.db,
              systemClock,
              { userId: session.userId, client },
              { type: "identity.signed_in", payload: { userId: session.userId } },
            );
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
