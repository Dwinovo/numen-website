/**
 * identity：账号、登录、会话、手机号验证、角色权限。
 * 这是模块唯一的公开入口，别的模块和应用只能从这里引用。
 */
import { createPhoneVerification, type PhoneVerificationDeps } from "./phone-verification";

export { maskPhone, normalizePhone } from "./phone";
export type {
  PhoneVerification,
  SendCodeResult,
  VerificationCodeSender,
  VerificationPurpose,
} from "./phone-verification";

export type IdentityDeps = PhoneVerificationDeps;

export function createIdentityModule(deps: IdentityDeps) {
  return {
    phoneVerification: createPhoneVerification(deps),
  };
}

export type IdentityModule = ReturnType<typeof createIdentityModule>;
