import { type Db, escapeLike, uniqueViolation } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type ClientInfo,
  type Clock,
  type ContentScanner,
  type HumanProof,
  isId,
  newId,
  type RateLimiter,
  type ScanText,
  systemClock,
} from "@numen/kernel";
import { asc, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import type { Auth } from "./auth";
import { type ContactChannel, normalizeContact, normalizeEmail } from "./contact";
import { profile, role, user, userRole } from "./db/schema";
import { emitIdentity } from "./emit";
import { revokeGameGrants } from "./game";
import { maskPhone, normalizePhone } from "./phone";
import type { Authorization } from "./rbac/authorization";
import { identityPermissions } from "./rbac/permissions";
import { normalizeUsername } from "./username";
import type { VerificationCodes, VerificationPurpose } from "./verification-codes";

export interface AccountsDeps {
  db: Db;
  auth: Auth;
  codes: VerificationCodes;
  authorization: Authorization;
  rateLimiter: RateLimiter;
  /** 用户名等公开显示的资料要过的自动检查（敏感词等），和内容审核共用 */
  scanners: readonly ContentScanner[];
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

/** 账号设置页：自己的资料和绑定信息 */
export interface AccountSettings {
  username: string;
  displayName: string;
  bio: string;
  email: string;
  emailVerified: boolean;
  /** 脱敏后的手机号 */
  phone: string | null;
}

export interface ProfileInput {
  displayName: string;
  bio: string;
}

export const DISPLAY_NAME_MAX = 30;
export const BIO_MAX = 200;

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

/** 管理后台的用户列表 */
export interface UserAdminRow {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  /** 脱敏后的手机号 */
  phone: string | null;
  official: boolean;
  joinedAt: Date;
  bannedAt: Date | null;
  banReason: string | null;
  roles: { key: string; name: string }[];
}

/** 发验证码：发到哪种联系方式的哪个地址、做什么用 */
export interface CodeRequest {
  channel: ContactChannel;
  target: string;
  purpose: VerificationPurpose;
}

/** 凭验证码做事（登录、找回密码）：验证码发到了哪种联系方式的哪个地址 */
export interface CodeProof {
  channel: ContactChannel;
  target: string;
  code: string;
}

/** 登录：账号是邮箱或手机号（含「@」的当邮箱） */
export interface SignInInput {
  account: string;
  password: string;
}

/** 登录接口的上下文：请求头（Better Auth 要从里面取 Cookie 和客户端信息）、客户端 */
export interface SignInContext {
  headers: Headers;
  client: ClientInfo;
}

const WRONG_PASSWORD = new AppError("invalid", "identity.password_incorrect", "当前密码不正确");
/** 登录失败统一的说法：不透露是账号不存在还是密码不对 */
const BAD_CREDENTIALS = new AppError("unauthorized", "identity.bad_credentials", "账号或密码不正确");
/** 这个地址没有对应的账号 */
const NOT_REGISTERED: Record<ContactChannel, AppError> = {
  phone: new AppError("invalid", "identity.phone_not_registered", "这个手机号还没有注册"),
  email: new AppError("invalid", "identity.email_not_registered", "这个邮箱还没有注册"),
};
const PURPOSE_UNSUPPORTED = new AppError("invalid", "identity.code_purpose_unsupported", "不支持这样获取验证码");
/** 这些用途的验证码要先登录才能发 */
const SIGNED_IN_PURPOSES: ReadonlySet<VerificationPurpose> = new Set(["change_phone"]);
/** 同一个 IP、同一个账号的登录尝试次数（10 分钟内），防撞库和猜密码 */
const SIGN_IN_RULES = {
  ip: { limit: 30, windowSeconds: 600 },
  account: { limit: 10, windowSeconds: 600 },
} as const;
/**
 * 建会话时 databaseHooks 拒绝登录（封禁、注册没走完、系统账号）抛的是 Better Auth 的错误，
 * 换成模块的 AppError，接口层才能按 403 返回、前端显示原因。
 */
const SESSION_REFUSED: Record<string, AppError> = {
  ACCOUNT_BANNED: new AppError("forbidden", "identity.user_banned", "账号已被封禁"),
  ACCOUNT_INCOMPLETE: new AppError("forbidden", "identity.account_incomplete", "账号注册未完成，请重新注册"),
  SYSTEM_ACCOUNT: new AppError("forbidden", "identity.system_account", "系统账号不能登录"),
};
const authErrorCode = (error: unknown) => (error as { body?: { code?: string } }).body?.code;
const fromSessionError = (error: unknown): never => {
  throw SESSION_REFUSED[authErrorCode(error) ?? ""] ?? error;
};
const isAuthError = (error: unknown, code: string) => authErrorCode(error) === code;
const requireUser = (actor: Actor) => {
  if (!actor.userId) throw new AppError("unauthorized", "request.unauthorized", "请先登录");
  return actor.userId;
};
const assertPasswordShape = (password: string) => {
  if (password.length < 8 || password.length > 72) {
    throw new AppError("invalid", "identity.password_invalid", "密码需要 8–72 位");
  }
};

const MAX_PAGE_SIZE = 50;
const userNotFound = () => new AppError("not_found", "identity.user_not_found", "用户不存在");
const BAN_REASON_MAX = 500;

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

  /**
   * 公开显示的资料（用户名等）没有人工审核环节，所以比评论严：检查器拒绝或标记都不让用。
   * 原因不告诉用户，免得被用来试探词表。
   */
  async function assertProfileAllowed(texts: readonly ScanText[]) {
    for (const scanner of deps.scanners) {
      const { verdict } = await scanner.scan(texts);
      if (verdict !== "pass")
        throw new AppError("invalid", "identity.profile_rejected", "包含不允许使用的内容，请换一个");
    }
  }

  /** 每种联系方式怎么找到对应的账号（地址已经规范化）；没有返回 undefined */
  const userIdBy: Record<ContactChannel, (target: string) => Promise<string | undefined>> = {
    phone: async (phone) => {
      const [p] = await db.select({ userId: profile.userId }).from(profile).where(eq(profile.phone, phone));
      return p?.userId;
    },
    email: async (email) => {
      const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
      return u?.id;
    },
  };

  /** 按联系方式找账号，找不到就报「没有注册」 */
  async function registeredUser(channel: ContactChannel, target: string): Promise<string> {
    const userId = await userIdBy[channel](target);
    if (!userId) throw NOT_REGISTERED[channel];
    return userId;
  }

  /**
   * 每种联系方式能发哪些用途的验证码，以及发之前对地址的要求（免得收到验证码才发现用不了）：
   * 注册、换绑要求号码还没被用过，登录、找回密码要求已经注册过。表里没有的组合不发。
   */
  const registered = (channel: ContactChannel) => async (target: string) => {
    await registeredUser(channel, target);
  };
  const CODE_RULES: Record<ContactChannel, Partial<Record<VerificationPurpose, (target: string) => Promise<void>>>> = {
    phone: {
      register: (phone) => assertAvailable({ phone }),
      change_phone: (phone) => assertAvailable({ phone }),
      login: registered("phone"),
      reset_password: registered("phone"),
    },
    email: {
      reset_password: registered("email"),
    },
  };

  async function limitSignIn(scope: keyof typeof SIGN_IN_RULES, key: string) {
    const r = await deps.rateLimiter.consume(`identity:sign-in-${scope}:${key}`, SIGN_IN_RULES[scope]);
    if (!r.allowed) {
      throw new AppError("rate_limited", "identity.sign_in_rate_limited", "登录太频繁，请稍后再试", {
        retryAfterSeconds: r.retryAfterSeconds,
      });
    }
  }

  /** 登录用的账号换成 Better Auth 认的邮箱：邮箱原样（小写），手机号找到对应账号的邮箱；找不到返回 undefined */
  async function emailOfAccount(account: string): Promise<string | undefined> {
    const trimmed = account.trim();
    if (trimmed.includes("@")) return trimmed.toLowerCase();
    const userId = await userIdBy.phone(normalizePhone(trimmed));
    if (!userId) return undefined;
    const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId));
    return u?.email;
  }

  /** 需要本人再输一次密码的操作（换手机号）先过这一关 */
  async function assertPassword(password: string, headers: Headers) {
    await auth.api.verifyPassword({ body: { password }, headers }).catch((error: unknown) => {
      if (isAuthError(error, "INVALID_PASSWORD")) throw WRONG_PASSWORD;
      throw error;
    });
  }

  return {
    /**
     * 发验证码。能不能发、发之前对地址的要求都按 CODE_RULES（联系方式 × 用途）；有的用途还要求已登录。
     * 人机验证和限频在验证码服务里。
     */
    async requestCode(
      input: CodeRequest,
      context: { client: ClientInfo; viewer: Viewer | null; proof?: HumanProof | undefined },
    ) {
      const rule = CODE_RULES[input.channel][input.purpose];
      if (!rule) throw PURPOSE_UNSUPPORTED;
      if (SIGNED_IN_PURPOSES.has(input.purpose) && !context.viewer) {
        throw new AppError("unauthorized", "request.unauthorized", "请先登录");
      }
      await rule(normalizeContact[input.channel](input.target));
      return deps.codes.sendCode(input.channel, input.target, input.purpose, context.client, context.proof);
    },

    /**
     * 密码登录，账号可以是邮箱或手机号。手机号先换成账号的邮箱，再交给 Better Auth 核对密码、签发会话。
     * 账号不存在和密码不对说法一样；按 IP 和账号分别限频（Better Auth 自带的限频只管经它路由进来的请求）。
     */
    async signIn(input: SignInInput, context: SignInContext) {
      await limitSignIn("ip", context.client.ip ?? "unknown");
      await limitSignIn("account", input.account.trim().toLowerCase());
      const email = await emailOfAccount(input.account);
      if (!email) throw BAD_CREDENTIALS;
      const result = await auth.api
        .signInEmail({ body: { email, password: input.password }, headers: context.headers, returnHeaders: true })
        .catch((error: unknown) => {
          if (isAuthError(error, "INVALID_EMAIL_OR_PASSWORD")) throw BAD_CREDENTIALS;
          return fromSessionError(error);
        });
      return { headers: result.headers };
    },

    /**
     * 凭验证码找回密码（手机号或邮箱收到的 reset_password 验证码）：经 Better Auth 写入新密码并撤销这个账号所有的会话，
     * 之后要用新密码重新登录。
     */
    async resetPassword(input: CodeProof & { newPassword: string }, context: { client: ClientInfo }) {
      await limitSignIn("ip", context.client.ip ?? "unknown");
      assertPasswordShape(input.newPassword);
      const { target } = await deps.codes.verifyCode(input.channel, input.target, "reset_password", input.code);
      const userId = await registeredUser(input.channel, target);
      await revokeGameGrants(db, userId);
      await auth.api.resetPasswordFor({ body: { userId, newPassword: input.newPassword } });
      await emitIdentity(
        db,
        clock,
        { userId, client: context.client },
        { type: "identity.password_reset", payload: { userId, method: input.channel } },
      );
    },

    /** 凭验证码登录：核对 login 用途的验证码，找到这个地址对应的账号，签发会话 */
    async signInWithCode(input: CodeProof, context: SignInContext) {
      await limitSignIn("ip", context.client.ip ?? "unknown");
      const { target } = await deps.codes.verifyCode(input.channel, input.target, "login", input.code);
      const userId = await registeredUser(input.channel, target);
      const result = await auth.api
        .issueSession({ body: { userId }, headers: context.headers, returnHeaders: true })
        .catch(fromSessionError);
      return { headers: result.headers };
    },

    /** 账号设置页要显示的本人资料 */
    async settings(userId: string): Promise<AccountSettings | null> {
      if (!isId(userId)) return null;
      const [row] = await db
        .select({
          username: profile.username,
          displayName: profile.displayName,
          bio: profile.bio,
          phone: profile.phone,
          email: user.email,
          emailVerified: user.emailVerified,
        })
        .from(profile)
        .innerJoin(user, eq(user.id, profile.userId))
        .where(eq(profile.userId, userId));
      if (!row) return null;
      return { ...row, phone: row.phone ? maskPhone(row.phone) : null };
    },

    /** 改显示名和简介。它们公开显示、没有人工审核，所以和用户名一样要过自动检查 */
    async updateProfile(input: ProfileInput, actor: Actor) {
      const userId = requireUser(actor);
      const displayName = input.displayName.trim();
      const bio = input.bio.trim();
      if (displayName.length < 1 || displayName.length > DISPLAY_NAME_MAX) {
        throw new AppError("invalid", "identity.display_name_invalid", `显示名需要 1–${DISPLAY_NAME_MAX} 个字`);
      }
      if (bio.length > BIO_MAX) throw new AppError("invalid", "identity.bio_too_long", `简介最多 ${BIO_MAX} 个字`);
      await assertProfileAllowed([
        { source: "显示名", text: displayName },
        ...(bio ? [{ source: "简介", text: bio }] : []),
      ]);
      await db.transaction(async (tx) => {
        await tx.update(profile).set({ displayName, bio }).where(eq(profile.userId, userId));
        await emitIdentity(tx, clock, actor, {
          type: "identity.profile_updated",
          payload: { userId, displayName, bio },
        });
      });
    },

    /** 改密码：要输入当前密码；改完其他设备上的登录全部失效，返回的 headers 里是本设备的新登录 Cookie */
    async changePassword(
      input: { currentPassword: string; newPassword: string },
      context: { headers: Headers },
      actor: Actor,
    ) {
      const userId = requireUser(actor);
      assertPasswordShape(input.newPassword);
      const result = await auth.api
        .changePassword({
          body: { currentPassword: input.currentPassword, newPassword: input.newPassword, revokeOtherSessions: true },
          headers: context.headers,
          returnHeaders: true,
        })
        .catch((error: unknown) => {
          if (isAuthError(error, "INVALID_PASSWORD")) throw WRONG_PASSWORD;
          throw error;
        });
      await revokeGameGrants(db, userId);
      await emitIdentity(db, clock, actor, { type: "identity.password_changed", payload: { userId } });
      return { headers: result.headers };
    },

    /** 换绑手机号：要输入当前密码和新号码收到的验证码。新号码不能已被别的账号绑定 */
    async changePhone(
      input: { password: string; phone: string; code: string },
      context: { headers: Headers },
      actor: Actor,
    ) {
      const userId = requireUser(actor);
      const phone = normalizePhone(input.phone);
      await assertPassword(input.password, context.headers);
      await assertAvailable({ phone });
      await deps.codes.verifyCode("phone", phone, "change_phone", input.code);
      try {
        await db.transaction(async (tx) => {
          await tx.update(profile).set({ phone, phoneVerifiedAt: clock.now() }).where(eq(profile.userId, userId));
          await emitIdentity(tx, clock, actor, { type: "identity.phone_changed", payload: { userId } });
        });
      } catch (error) {
        const constraint = uniqueViolation(error);
        throw (constraint && CONFLICTS[constraint]) || error;
      }
      return { phone: maskPhone(phone) };
    },

    /**
     * 注册：校验 → 消耗手机验证码 → 建账号（Better Auth）→ 写资料和默认角色 → 登录。
     * 返回的 headers 里有登录 Cookie，接口层原样带回给浏览器。
     */
    async register(input: RegisterInput, context: { headers: Headers; client: ClientInfo }) {
      const limit = await deps.rateLimiter.consume(`identity:register-ip:${context.client.ip ?? "unknown"}`, {
        limit: 10,
        windowSeconds: 3600,
      });
      if (!limit.allowed) {
        throw new AppError("rate_limited", "identity.register_rate_limited", "注册太频繁，请稍后再试", {
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }

      const email = normalizeEmail(input.email);
      const username = normalizeUsername(input.username);
      const phone = normalizePhone(input.phone);
      assertPasswordShape(input.password);
      await assertProfileAllowed([{ source: "用户名", text: username }]);
      await assertAvailable({ email, username, phone });
      await deps.codes.verifyCode("phone", phone, "register", input.code);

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
          // 默认角色是系统授予的（不检查授权人的权限），注册事件记在本人名下
          await deps.authorization.grantRole(
            { userId, roleKey: deps.defaultRoleKey },
            { userId: null, client: context.client },
            tx,
          );
          await emitIdentity(
            tx,
            clock,
            { userId, client: context.client },
            { type: "identity.user_registered", payload: { userId, username } },
          );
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

    /**
     * 按 ID 批量取作者信息（列表页显示作者用）。被封禁的默认不返回，调用方按「已注销用户」显示；
     * 管理后台要看到所有人，传 includeBanned。
     */
    async authorsByIds(
      ids: readonly string[],
      options: { includeBanned?: boolean } = {},
    ): Promise<Map<string, AuthorSummary>> {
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
          .filter((r) => options.includeBanned || !r.bannedAt)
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

    /** 封禁：立即让该用户所有会话失效；他发布的内容由 catalog 收到事件后隐藏。 */
    async ban(input: { userId: string; reason: string }, actor: Actor) {
      if (!isId(input.userId)) throw userNotFound();
      const reason = input.reason.trim();
      if (actor.userId !== null) {
        await deps.authorization.require(actor.userId, identityPermissions.userBan.key);
        if (actor.userId === input.userId) throw new AppError("invalid", "identity.cannot_ban_self", "不能封禁自己");
        await deps.authorization.assertOutranks(actor.userId, input.userId);
      }
      if (reason.length < 2) throw new AppError("invalid", "identity.reason_required", "请写明封禁原因");
      if (reason.length > BAN_REASON_MAX) {
        throw new AppError("invalid", "identity.reason_too_long", `原因不能超过 ${BAN_REASON_MAX} 个字`);
      }
      await db.transaction(async (tx) => {
        const updated = await tx
          .update(profile)
          .set({ bannedAt: clock.now(), banReason: reason })
          .where(eq(profile.userId, input.userId))
          .returning({ userId: profile.userId, kind: profile.kind });
        if (updated.length === 0) throw userNotFound();
        if (updated[0]?.kind === "system") throw new AppError("invalid", "identity.system_account", "不能封禁系统账号");
        await revokeGameGrants(tx, input.userId);
        await emitIdentity(tx, clock, actor, {
          type: "identity.user_banned",
          payload: { userId: input.userId, reason },
        });
      });
      const ctx = await auth.$context;
      await ctx.internalAdapter.deleteUserSessions(input.userId);
      await deps.authorization.invalidateAll();
    },

    async unban(input: { userId: string }, actor: Actor) {
      if (actor.userId !== null) await deps.authorization.require(actor.userId, identityPermissions.userBan.key);
      if (!isId(input.userId)) throw userNotFound();
      await db.transaction(async (tx) => {
        const updated = await tx
          .update(profile)
          .set({ bannedAt: null, banReason: null })
          .where(eq(profile.userId, input.userId))
          .returning({ userId: profile.userId });
        if (updated.length === 0) throw userNotFound();
        await emitIdentity(tx, clock, actor, { type: "identity.user_unbanned", payload: { userId: input.userId } });
      });
      await deps.authorization.invalidateAll();
    },

    /** 数据看板：一共多少账号（不含站点自己的系统账号）、其中被封禁的 */
    async stats(actor: Actor): Promise<{ total: number; banned: number }> {
      if (actor.userId !== null) await deps.authorization.require(actor.userId, identityPermissions.userView.key);
      const [row] = await db
        .select({ total: count(), banned: sql<number>`count(*) filter (where ${profile.bannedAt} is not null)` })
        .from(profile)
        .where(ne(profile.kind, "system"));
      return { total: row?.total ?? 0, banned: Number(row?.banned ?? 0) };
    },

    /** 管理后台的用户列表：按用户名、显示名、邮箱搜索，或者直接给用户 ID。手机号脱敏。 */
    async search(
      query: { q?: string | undefined; page?: number | undefined; pageSize?: number | undefined },
      actor: Actor,
    ): Promise<{ items: UserAdminRow[]; total: number; page: number; pageSize: number }> {
      if (actor.userId !== null) await deps.authorization.require(actor.userId, identityPermissions.userView.key);
      const pageSize = Math.min(Math.max(1, query.pageSize ?? 30), MAX_PAGE_SIZE);
      const page = Math.max(1, Math.floor(query.page ?? 1));
      const q = query.q?.trim();
      const pattern = q ? `%${escapeLike(q.toLowerCase())}%` : "";
      const where = q
        ? isId(q)
          ? eq(profile.userId, q)
          : or(ilike(profile.username, pattern), ilike(profile.displayName, pattern), ilike(user.email, pattern))
        : undefined;
      const [rows, [totalRow]] = await Promise.all([
        db
          .select({
            userId: profile.userId,
            username: profile.username,
            displayName: profile.displayName,
            email: user.email,
            phone: profile.phone,
            kind: profile.kind,
            joinedAt: profile.createdAt,
            bannedAt: profile.bannedAt,
            banReason: profile.banReason,
          })
          .from(profile)
          .innerJoin(user, eq(user.id, profile.userId))
          .where(where)
          .orderBy(desc(profile.createdAt), asc(profile.userId))
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db.select({ total: count() }).from(profile).innerJoin(user, eq(user.id, profile.userId)).where(where),
      ]);
      const roleRows =
        rows.length === 0
          ? []
          : await db
              .select({ userId: userRole.userId, key: role.key, name: role.name })
              .from(userRole)
              .innerJoin(role, eq(role.id, userRole.roleId))
              .where(
                inArray(
                  userRole.userId,
                  rows.map((r) => r.userId),
                ),
              )
              .orderBy(asc(role.createdAt));
      return {
        items: rows.map(({ kind, phone, ...r }) => ({
          ...r,
          phone: phone ? maskPhone(phone) : null,
          official: kind === "system",
          roles: roleRows.filter((x) => x.userId === r.userId).map(({ key, name }) => ({ key, name })),
        })),
        total: totalRow?.total ?? 0,
        page,
        pageSize,
      };
    },
  };
}

export type Accounts = ReturnType<typeof createAccounts>;
