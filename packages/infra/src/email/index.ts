import type { EmailMessage, EmailSender } from "@numen/kernel";

/**
 * 开发用：不真发邮件，把内容打印到日志（找回密码的链接在服务端日志里看）。
 * 腾讯云邮件推送（SES）配好后加一个 TencentEmailSender，改 EMAIL_PROVIDER 即可。
 */
export class ConsoleEmailSender implements EmailSender {
  constructor(private readonly log: (line: string) => void = (l) => console.info(l)) {}

  async send(message: EmailMessage) {
    this.log(`[email:console] to=${message.to} subject=${message.subject}\n${message.text}`);
    return {};
  }
}
