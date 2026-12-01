/**
 * notification：站内通知、邮件、短信。
 * 别的模块不直接碰短信和邮件服务商，统一经由这里；渠道（短信、邮件……）是注入的端口。
 */
import type { Db } from "@numen/db-kit";
import type { EmailSender, SmsSender } from "@numen/kernel";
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

    /** 发送验证码短信。签名和模板 ID 由短信适配器按配置决定。 */
    async sendVerificationCode(phoneE164: string, code: string, ttlMinutes: number): Promise<void> {
      await deps.sms.send({ to: phoneE164, template: "verification_code", params: [code, String(ttlMinutes)] });
    },

    /**
     * 腾讯云要求模板里链接的域名写死，所以模板里是固定网址 + {{token}}，这里只传令牌；
     * 纯文本版本带完整链接。模板原文见 deploy/tencent-ses/templates.mjs，链接路径要和那里一致。
     */
    async sendPasswordResetLink(to: string, link: EmailLink, ttlMinutes: number): Promise<void> {
      await deps.email.send({
        to,
        subject: `【${siteName}】重设密码`,
        template: "password_reset",
        params: { token: link.token, minutes: String(ttlMinutes) },
        text: [
          `你正在重设${siteName}账号的密码，打开下面的链接设置新密码：`,
          link.url,
          `链接 ${ttlMinutes} 分钟内有效，只能使用一次。如果不是你本人操作，请忽略这封邮件，你的密码不会改变。`,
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
