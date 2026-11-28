/**
 * notification：站内通知、邮件、短信。
 * 别的模块不直接碰短信服务商，统一经由这里；渠道（短信、邮件……）是注入的端口。
 */
import type { SmsSender } from "@numen/kernel";

export interface NotificationDeps {
  sms: SmsSender;
}

export function createNotificationModule(deps: NotificationDeps) {
  return {
    /** 发送验证码短信。签名和模板 ID 由短信适配器按配置决定。 */
    async sendVerificationCode(phoneE164: string, code: string, ttlMinutes: number): Promise<void> {
      await deps.sms.send({ to: phoneE164, template: "verification_code", params: [code, String(ttlMinutes)] });
    },
  };
}

export type NotificationModule = ReturnType<typeof createNotificationModule>;
