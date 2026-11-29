import { type Db, uniqueViolation } from "@numen/db-kit";
import { AppError, type Clock, newId, type RateLimiter, systemClock } from "@numen/kernel";
import { eq, inArray } from "drizzle-orm";
import type { Auth } from "./auth";
import { profile, user } from "./db/schema";
import { normalizePhone } from "./phone";
import type { PhoneVerification } from "./phone-verification";
import type { Authorization } from "./rbac/authorization";
import { identityPermissions } from "./rbac/permissions";
import { normalizeUsername } from "./username";

export interface AccountsDeps {
  db: Db;
  auth: Auth;
  phoneVerification: PhoneVerification;
  authorization: Authorization;
  rateLimiter: RateLimiter;
  /** 新用户自动获得的角色 */
  defaultRoleKey: string;
  clock?: Clock;
}

export interface RegisterInput {
  email: string;
  password: string;
  username: string;
  phone: string;
  code: string;
}

/** 当前登录的人。页面和接口层拿它做展示和鉴权。 */
export interface Viewer {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
}

/** 列表、详情里显示作者用的最少信息 */
export interface AuthorSummary {
  userId: string;
  username: string;
  displayName: string;
  /** 站点官方账号 */
  official: boolean;
}

export interface PublicProfile {
  userId: string;
  official: boolean;
  username: string;
  displayName: string;
  bio: string;
  image: string | null;
  joinedAt: Date;
}

const CONFLICTS: Record<string, AppError> = {
  profile_username_key: new AppError("conflict", "identity.username_taken", "用户名已被使用"),
  profile_phone_key: new AppError("conflict", "identity.phone_taken", "这个手机号已经注册过了"),
  user_email_unique: new AppError("conflict", "identity.email_taken", "这个邮箱已经注册过了"),
};

export function createAccounts(deps: AccountsDeps) {
  const { db, auth } = deps;
  const clock = deps.clock ?? systemClock;

  async function assertAvailable(fields: { email?: string; username?: string; phone?: string }) {
    if (fields.email) {
      // Better Auth 存的邮箱都是小写
      const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, fields.email));
      if (u) throw CONFLICTS.user_email_unique!;
    }
    if (fields.username) {
      const [p] = await db.select({ id: profile.userId }).from(profile).where(eq(profile.username, fields.username));
      if (p) throw CONFLICTS.profile_username_key!;
    }
    if (fields.phone) {
      const [p] = await db.select({ id: profile.userId }).from(profile).where(eq(profile.phone, fields.phone));
      if (p) throw CONFLICTS.profile_phone_key!;
    }
  }

  return {
    /** 发注册验证码前先查手机号有没有被占用，免得用户收到验证码才发现注册不了。 */
    async assertPhoneAvailable(phoneInput: string) {
      await assertAvailable({ phone: normalizePhone(phoneInput) });
    },

    /**
     * 注册：校验 → 消耗手机验证码 → 建账号（Better Auth）→ 写资料和默认角色 → 登录。
     * 返回的 headers 里有登录 Cookie，接口层原样带回给浏览器。
     */
    async register(input: RegisterInput, context: { headers: Headers; ip: string }) {
      const limit = await deps.rateLimiter.consume(`identity:register-ip:${context.ip}`, {
        limit: 10,
        windowSeconds: 3600,
      });
      if (!limit.allowed) {
        throw new AppError("rate_limited", "identity.register_rate_limited", "注册太频繁，请稍后再试", {
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }

      const email = input.email.trim().toLowerCase();
      const username = normalizeUsername(input.username);
      const phone = normalizePhone(input.phone);
      if (input.password.length < 8 || input.password.length > 72) {
        throw new AppError("invalid", "identity.password_invalid", "密码需要 8–72 位");
      }
      await assertAvailable({ email, username, phone });
      await deps.phoneVerification.verifyCode(phone, "register", input.code);

      const created = await auth.api
        .signUpEmail({ body: { email, password: input.password, name: username }, headers: context.headers })
        .catch((error: unknown) => {
          if ((error as { body?: { code?: string } }).body?.code === "USER_ALREADY_EXISTS") {
            throw CONFLICTS.user_email_unique!;
          }
          throw error;
        });
      const userId = created.user.id;

      try {
        await db.transaction(async (tx) => {
          await tx.insert(profile).values({
            userId,
            username,
            displayName: username,
            phone,
            phoneVerifiedAt: clock.now(),
          });
          await deps.authorization.grantRole({ actorId: null, userId, roleKey: deps.defaultRoleKey }, tx);
        });
      } catch (error) {
        // 并发注册撞上唯一约束：把刚建的账号删掉，按冲突返回
        await db.delete(user).where(eq(user.id, userId));
        const constraint = uniqueViolation(error);
        const conflict = constraint ? CONFLICTS[constraint] : undefined;
        throw conflict ?? error;
      }

      const signedIn = await auth.api.signInEmail({
        body: { email, password: input.password },
        headers: context.headers,
        returnHeaders: true,
      });
      return { userId, username, headers: signedIn.headers };
    },

    /** 从请求头里的 Cookie 取当前登录的人；没登录、会话过期、被封禁都返回 null。 */
    async viewer(headers: Headers): Promise<Viewer | null> {
      const result = await auth.api.getSession({ headers });
      if (!result) return null;
      const [p] = await db
        .select({ username: profile.username, displayName: profile.displayName, bannedAt: profile.bannedAt })
        .from(profile)
        .where(eq(profile.userId, result.user.id));
      if (!p || p.bannedAt) return null;
      return {
        userId: result.user.id,
        username: p.username,
        displayName: p.displayName,
        email: result.user.email,
        emailVerified: result.user.emailVerified,
      };
    },

    async profileByUsername(usernameInput: string): Promise<PublicProfile | null> {
      const username = usernameInput.trim().toLowerCase();
      const [row] = await db
        .select({
          userId: profile.userId,
          kind: profile.kind,
          username: profile.username,
          displayName: profile.displayName,
          bio: profile.bio,
          image: user.image,
          joinedAt: profile.createdAt,
          bannedAt: profile.bannedAt,
        })
        .from(profile)
        .innerJoin(user, eq(user.id, profile.userId))
        .where(eq(profile.username, username));
      if (!row || row.bannedAt) return null;
      const { bannedAt: _hidden, kind, ...rest } = row;
      return { ...rest, official: kind === "system" };
    },

    /** 按 ID 批量取作者信息（列表页显示作者用）。被封禁的不返回，调用方按「已注销用户」显示。 */
    async authorsByIds(ids: readonly string[]): Promise<Map<string, AuthorSummary>> {
      const unique = [...new Set(ids)];
      if (unique.length === 0) return new Map();
      const rows = await db
        .select({
          userId: profile.userId,
          username: profile.username,
          displayName: profile.displayName,
          kind: profile.kind,
          bannedAt: profile.bannedAt,
        })
        .from(profile)
        .where(inArray(profile.userId, unique));
      return new Map(
        rows
          .filter((r) => !r.bannedAt)
          .map((r) => [
            r.userId,
            { userId: r.userId, username: r.username, displayName: r.displayName, official: r.kind === "system" },
          ]),
      );
    },

    /**
     * 建站点自己的系统账号（如发布官方技能的 numen），已存在就直接返回。
     * 系统账号没有密码、不能登录，邮箱用保留域名 .invalid 占位。
     */
    async ensureSystemAccount(input: { username: string; displayName: string; bio?: string }): Promise<string> {
      const username = normalizeUsername(input.username, { allowReserved: true });
      const [existing] = await db
        .select({ userId: profile.userId, kind: profile.kind })
        .from(profile)
        .where(eq(profile.username, username));
      if (existing) {
        if (existing.kind !== "system") throw new Error(`用户名 ${username} 已被普通账号占用`);
        return existing.userId;
      }
      const userId = newId();
      await db.transaction(async (tx) => {
        await tx.insert(user).values({ id: userId, name: username, email: `${username}@system.invalid` });
        await tx.insert(profile).values({
          userId,
          kind: "system",
          username,
          displayName: input.displayName,
          bio: input.bio ?? "",
        });
      });
      return userId;
    },

    /** 封禁：立即让该用户所有会话失效。 */
    async ban(input: { actorId: string; userId: string; reason: string }) {
      await deps.authorization.require(input.actorId, identityPermissions.userBan.key);
      if (input.actorId === input.userId) throw new AppError("invalid", "identity.cannot_ban_self", "不能封禁自己");
      const updated = await db
        .update(profile)
        .set({ bannedAt: clock.now(), banReason: input.reason })
        .where(eq(profile.userId, input.userId))
        .returning({ userId: profile.userId });
      if (updated.length === 0) throw new AppError("not_found", "identity.user_not_found", "用户不存在");
      const ctx = await auth.$context;
      await ctx.internalAdapter.deleteUserSessions(input.userId);
      await deps.authorization.invalidateAll();
    },

    async unban(input: { actorId: string; userId: string }) {
      await deps.authorization.require(input.actorId, identityPermissions.userBan.key);
      await db.update(profile).set({ bannedAt: null, banReason: null }).where(eq(profile.userId, input.userId));
      await deps.authorization.invalidateAll();
    },
  };
}

export type Accounts = ReturnType<typeof createAccounts>;
