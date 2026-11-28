/**
 * notification：站内通知、邮件、短信。
 * 别的模块不直接碰短信和邮件服务商，统一经由这里；渠道（短信、邮件……）是注入的端口。
 */
import type { EmailSender, SmsSender } from "@numen/kernel";

export interface NotificationDeps {
  sms: SmsSender;
  email: EmailSender;
  siteName: string;
}

export function createNotificationModule(deps: NotificationDeps) {
  const { siteName } = deps;
  return {
    /** 发送验证码短信。签名和模板 ID 由短信适配器按配置决定。 */
    async sendVerificationCode(phoneE164: string, code: string, ttlMinutes: number): Promise<void> {
      await deps.sms.send({ to: phoneE164, template: "verification_code", params: [code, String(ttlMinutes)] });
    },

    async sendPasswordResetLink(to: string, url: string, ttlMinutes: number): Promise<void> {
      await deps.email.send({
        to,
        subject: `【${siteName}】重设密码`,
        text: [
          "你正在重设密码，点击下面的链接设置新密码：",
          url,
          `链接 ${ttlMinutes} 分钟内有效，只能使用一次。`,
          "如果不是你本人操作，请忽略这封邮件，你的密码不会改变。",
        ].join("\n\n"),
      });
    },

    async sendEmailVerificationLink(to: string, url: string): Promise<void> {
      await deps.email.send({
        to,
        subject: `【${siteName}】验证邮箱`,
        text: ["点击下面的链接验证你的邮箱：", url, "如果不是你本人操作，请忽略这封邮件。"].join("\n\n"),
      });
    },
  };
}

export type NotificationModule = ReturnType<typeof createNotificationModule>;
