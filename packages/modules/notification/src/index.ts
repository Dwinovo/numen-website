/**
 * notification：站内通知、邮件、短信。
 * 别的模块不直接碰短信和邮件服务商，统一经由这里；渠道（短信、邮件……）是注入的端口。
 */
import type { Db } from "@numen/db-kit";
import type { EmailSender, SmsSender, SmsTemplate } from "@numen/kernel";
import { createInbox } from "./inbox";

export type { Inbox, InboxPage, Notice, NoticeView } from "./inbox";

/** 邮件里的一次性链接：完整网址给纯文本版，令牌给服务商模板 */
export interface EmailLink {
  url: string;
  token: string;
}

export interface NotificationDeps {
  db: Db;
  sms: SmsSender;
  email: EmailSender;
  siteName: string;
}

export function createNotificationModule(deps: NotificationDeps) {
  const { siteName } = deps;
  return {
    /** 站内通知 */
    inbox: createInbox({ db: deps.db }),

    /** 发送验证码短信，`template` 决定文案里写的用途。签名和模板 ID 由短信适配器按配置决定。 */
    async sendSmsCode(phoneE164: string, template: SmsTemplate, code: string, ttlMinutes: number): Promise<void> {
      await deps.sms.send({ to: phoneE164, template, params: [code, String(ttlMinutes)] });
    },

    /** 发送验证码邮件（通用模板，用途不写进邮件，只给验证码和有效期）。模板原文见 deploy/tencent-ses/templates.mjs */
    async sendEmailCode(to: string, code: string, ttlMinutes: number): Promise<void> {
      await deps.email.send({
        to,
        subject: `【${siteName}】验证码`,
        template: "verification_code",
        params: { code, minutes: String(ttlMinutes) },
        text: [
          `你的${siteName}验证码是：${code}`,
          `${ttlMinutes} 分钟内有效。如果不是你本人操作，请忽略这封邮件。`,
        ].join("\n\n"),
      });
    },

    async sendEmailVerificationLink(to: string, link: EmailLink): Promise<void> {
      await deps.email.send({
        to,
        subject: `【${siteName}】验证邮箱`,
        template: "email_verification",
        params: { token: link.token },
        text: [
          `打开下面的链接，验证这是你在${siteName}使用的邮箱：`,
          link.url,
          "如果不是你本人操作，请忽略这封邮件。",
        ].join("\n\n"),
      });
    },
  };
}

export type NotificationModule = ReturnType<typeof createNotificationModule>;
