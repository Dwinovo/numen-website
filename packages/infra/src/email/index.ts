import type { EmailMessage, EmailSender, EmailTemplate } from "@numen/kernel";
import * as tencentcloud from "tencentcloud-sdk-nodejs-ses";

/**
 * 开发用：不真发邮件，把纯文本全文打印到日志（找回密码的链接在服务端日志里看）。
 */
export class ConsoleEmailSender implements EmailSender {
  constructor(private readonly log: (line: string) => void = (l) => console.info(l)) {}

  async send(message: EmailMessage) {
    this.log(
      `[email:console] to=${message.to} template=${message.template} subject=${message.subject}\n${message.text}`,
    );
    return {};
  }
}

export interface TencentEmailConfig {
  secretId: string;
  secretKey: string;
  region: string;
  /** 发件人，如 `言出法随 <noreply@mail.numenai.cn>` */
  from: string;
  /** 逻辑模板名 → 腾讯云邮件模板 ID */
  templates: Record<EmailTemplate, number>;
}

/** 腾讯云邮件推送（SES）。发件地址、模板 ID 都来自配置。 */
export class TencentEmailSender implements EmailSender {
  private readonly client: InstanceType<typeof tencentcloud.ses.v20201002.Client>;

  constructor(private readonly config: TencentEmailConfig) {
    this.client = new tencentcloud.ses.v20201002.Client({
      credential: { secretId: config.secretId, secretKey: config.secretKey },
      region: config.region,
      profile: { httpProfile: { reqTimeout: 10 } },
    });
  }

  async send(message: EmailMessage) {
    const res = await this.client.SendEmail({
      FromEmailAddress: this.config.from,
      Destination: [message.to],
      Subject: message.subject,
      Template: { TemplateID: this.config.templates[message.template], TemplateData: JSON.stringify(message.params) },
      // 1 = 触发类邮件（验证码、通知），走事务通道，不带退订链接
      TriggerType: 1,
    });
    return { providerMessageId: res.MessageId };
  }
}
