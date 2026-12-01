/**
 * identity：账号、登录、会话、手机号验证、角色权限。
 * 这是模块唯一的公开入口，别的模块和应用只能从这里引用。
 */

import type { Db } from "@numen/db-kit";
import type { ClientHeaderNames, ContentScanner, HumanVerifier, RateLimiter, TtlStore } from "@numen/kernel";
import { createAccounts } from "./accounts";
import { createAuth, type EmailLink } from "./auth";
import { createPhoneVerification, type VerificationCodeSender } from "./phone-verification";
import { createAuthorization } from "./rbac/authorization";

export type {
  AccountSettings,
  AuthorSummary,
  PhoneCodePurpose,
  ProfileInput,
  PublicProfile,
  RegisterInput,
  UserAdminRow,
  Viewer,
} from "./accounts";
export { BIO_MAX, DISPLAY_NAME_MAX } from "./accounts";
export type { Auth, EmailLink } from "./auth";
export { outbox as identityOutbox } from "./db/schema";
export { type IdentityEvents, identityEventLabels } from "./events";
export { maskPhone, normalizePhone } from "./phone";
export type {
  PhoneVerification,
  SendCodeResult,
  VerificationCodeSender,
  VerificationPurpose,
} from "./phone-verification";
export type { Authorization, RoleDefinition } from "./rbac/authorization";
export { identityPermissions } from "./rbac/permissions";
export { normalizeUsername } from "./username";

export interface IdentityDeps {
  db: Db;
  store: TtlStore;
  rateLimiter: RateLimiter;
  /** 用户名等公开资料要过的自动检查（敏感词等） */
  scanners: readonly ContentScanner[];
  /** 验证码摘要密钥 */
  verificationSecret: string;
  sendCode: VerificationCodeSender;
  /** 发短信前的人机验证 */
  human: HumanVerifier;
  auth: {
    secret: string;
    siteUrl: string;
    clientHeaders: ClientHeaderNames;
    secureCookies: boolean;
  };
  sendPasswordResetLink: (email: string, link: EmailLink, ttlMinutes: number) => Promise<void>;
  sendEmailVerificationLink: (email: string, link: EmailLink) => Promise<void>;
  /** 新注册用户自动获得的角色 key */
  defaultRoleKey: string;
}

export function createIdentityModule(deps: IdentityDeps) {
  const phoneVerification = createPhoneVerification({
    store: deps.store,
    rateLimiter: deps.rateLimiter,
    sendCode: deps.sendCode,
    human: deps.human,
    secret: deps.verificationSecret,
  });
  const auth = createAuth({
    db: deps.db,
    store: deps.store,
    ...deps.auth,
    sendPasswordResetLink: deps.sendPasswordResetLink,
    sendEmailVerificationLink: deps.sendEmailVerificationLink,
  });
  const authorization = createAuthorization({ db: deps.db, store: deps.store });
  const accounts = createAccounts({
    db: deps.db,
    auth,
    phoneVerification,
    authorization,
    rateLimiter: deps.rateLimiter,
    scanners: deps.scanners,
    defaultRoleKey: deps.defaultRoleKey,
  });

  return {
    phoneVerification,
    /** Better Auth 实例：接口层把 /api/auth/* 交给 auth.handler */
    auth,
    authorization,
    accounts,
  };
}

export type IdentityModule = ReturnType<typeof createIdentityModule>;
