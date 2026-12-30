/**
 * identity：账号、登录、会话、手机号验证、角色权限。
 * 这是模块唯一的公开入口，别的模块和应用只能从这里引用。
 */

import type { Db } from "@numen/db-kit";
import type { ClientHeaderNames, ContentScanner, HumanVerifier, RateLimiter, TtlStore } from "@numen/kernel";
import { createAccounts } from "./accounts";
import { createAuth, type EmailLink } from "./auth";
import type { ContactChannel } from "./contact";
import { createGameAccess } from "./game";
import { createAuthorization } from "./rbac/authorization";
import { createVerificationCodes, type VerificationCodeSender } from "./verification-codes";

export type {
  AccountSettings,
  AuthorSummary,
  CodeProof,
  CodeRequest,
  ProfileInput,
  PublicProfile,
  RegisterInput,
  UserAdminRow,
  Viewer,
} from "./accounts";
export { BIO_MAX, DISPLAY_NAME_MAX } from "./accounts";
export type { Auth, EmailLink } from "./auth";
export { CONTACT_CHANNELS, type ContactChannel, normalizeEmail } from "./contact";
export { outbox as identityOutbox } from "./db/schema";
export { type IdentityEvents, identityEventLabels } from "./events";
export { identityMetrics } from "./metrics";
export { maskPhone, normalizePhone } from "./phone";
export type { Authorization, RoleDefinition } from "./rbac/authorization";
export { identityPermissions } from "./rbac/permissions";
export { normalizeUsername } from "./username";
export {
  type SendCodeResult,
  VERIFICATION_PURPOSES,
  type VerificationCodeDelivery,
  type VerificationCodeSender,
  type VerificationCodes,
  type VerificationPurpose,
} from "./verification-codes";

export interface IdentityDeps {
  db: Db;
  store: TtlStore;
  rateLimiter: RateLimiter;
  /** 用户名等公开资料要过的自动检查（敏感词等） */
  scanners: readonly ContentScanner[];
  /** 验证码摘要密钥 */
  verificationSecret: string;
  /** 验证码怎么发到每种联系方式（手机号发短信、邮箱发邮件） */
  sendCode: Record<ContactChannel, VerificationCodeSender>;
  /** 发短信前的人机验证 */
  human: HumanVerifier;
  auth: {
    secret: string;
    siteUrl: string;
    clientHeaders: ClientHeaderNames;
    secureCookies: boolean;
  };
  sendEmailVerificationLink: (email: string, link: EmailLink) => Promise<void>;
  /** 新注册用户自动获得的角色 key */
  defaultRoleKey: string;
}

export function createIdentityModule(deps: IdentityDeps) {
  const codes = createVerificationCodes({
    store: deps.store,
    rateLimiter: deps.rateLimiter,
    senders: deps.sendCode,
    human: deps.human,
    secret: deps.verificationSecret,
  });
  const auth = createAuth({
    db: deps.db,
    store: deps.store,
    ...deps.auth,
    sendEmailVerificationLink: deps.sendEmailVerificationLink,
  });
  const authorization = createAuthorization({ db: deps.db, store: deps.store });
  const accounts = createAccounts({
    db: deps.db,
    auth,
    codes,
    authorization,
    rateLimiter: deps.rateLimiter,
    scanners: deps.scanners,
    defaultRoleKey: deps.defaultRoleKey,
  });

  return {
    codes,
    game: createGameAccess(deps.db, () => auth.api.getJwks(), deps.auth.siteUrl, deps.auth.secret),
    /** Better Auth 实例：接口层把 /api/auth/* 交给 auth.handler */
    auth,
    authorization,
    accounts,
  };
}

export type IdentityModule = ReturnType<typeof createIdentityModule>;
