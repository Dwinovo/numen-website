/** identity 对外发布的事件。payload 只放 ID 和字符串，会原样存进发件箱。 */
export interface IdentityEvents {
  "identity.user_registered": { userId: string; username: string };
  "identity.signed_in": { userId: string };
  "identity.user_banned": { userId: string; reason: string };
  "identity.user_unbanned": { userId: string };
  "identity.role_granted": { userId: string; roleKey: string };
  "identity.role_revoked": { userId: string; roleKey: string };
  "identity.profile_updated": { userId: string; displayName: string; bio: string };
  "identity.password_changed": { userId: string };
  /** 找回密码：短信验证码或邮件链接 */
  "identity.password_reset": { userId: string; method: "phone" | "email" };
  "identity.phone_changed": { userId: string };
}

export const identityEventLabels: Record<keyof IdentityEvents, string> = {
  "identity.user_registered": "注册",
  "identity.signed_in": "登录",
  "identity.user_banned": "封禁用户",
  "identity.user_unbanned": "解封用户",
  "identity.role_granted": "授予角色",
  "identity.role_revoked": "撤销角色",
  "identity.profile_updated": "修改资料",
  "identity.password_changed": "修改密码",
  "identity.password_reset": "重设密码",
  "identity.phone_changed": "更换手机号",
};

type Event = { [K in keyof IdentityEvents]: { type: K; payload: IdentityEvents[K] } }[keyof IdentityEvents];
export type IdentityEvent = Event;
