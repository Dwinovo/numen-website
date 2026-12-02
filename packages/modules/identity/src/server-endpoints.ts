import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";

/**
 * Better Auth 插件：identity 自己核实过身份之后，只有 Better Auth 才能做的那几步。
 * 核实身份（短信验证码怎么核对、要不要限频、手机号对应哪个账号）都在 identity 的用例里；这里的端点只做 Better Auth 内部的写入，
 * 和它自带的登录、找回密码走同一套（会话照常经过 databaseHooks 的封禁检查和登录日志，密码照它的规则哈希）。
 *
 * 全是 serverOnly 端点：只能在服务端经 auth.api.* 调用，HTTP 上访问不到，不会变成「给任意账号发会话 / 改密码」的接口。
 */
export const identityServerEndpoints = () =>
  ({
    id: "numen-identity-server",
    endpoints: {
      /** 给这个账号建会话、写签名 Cookie（短信验证码登录） */
      issueSession: createAuthEndpoint.serverOnly(
        { method: "POST", body: z.object({ userId: z.string().min(1) }) },
        async (ctx) => {
          const user = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
          if (!user) throw new APIError("NOT_FOUND", { message: "user not found" });
          const session = await ctx.context.internalAdapter.createSession(user.id);
          if (!session) throw new APIError("INTERNAL_SERVER_ERROR", { message: "failed to create session" });
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ userId: user.id });
        },
      ),

      /**
       * 重设这个账号的密码（短信验证码找回密码）。和 Better Auth 自带的邮件找回一样：长度按它的配置检查，
       * 先撤销这个账号所有的会话（开了 revokeSessionsOnPasswordReset 时），再写入新密码的哈希。
       */
      resetPasswordFor: createAuthEndpoint.serverOnly(
        { method: "POST", body: z.object({ userId: z.string().min(1), newPassword: z.string() }) },
        async (ctx) => {
          const { minPasswordLength, maxPasswordLength } = ctx.context.password.config;
          const { userId, newPassword } = ctx.body;
          if (newPassword.length < minPasswordLength) throw new APIError("BAD_REQUEST", { code: "PASSWORD_TOO_SHORT" });
          if (newPassword.length > maxPasswordLength) throw new APIError("BAD_REQUEST", { code: "PASSWORD_TOO_LONG" });
          if (!(await ctx.context.internalAdapter.findCredentialAccount(userId))) {
            throw new APIError("NOT_FOUND", { message: "credential account not found" });
          }
          const hash = await ctx.context.password.hash(newPassword);
          if (ctx.context.options.emailAndPassword?.revokeSessionsOnPasswordReset) {
            await ctx.context.internalAdapter.deleteUserSessions(userId);
          }
          await ctx.context.internalAdapter.updatePassword(userId, hash);
          return ctx.json({ userId });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;
