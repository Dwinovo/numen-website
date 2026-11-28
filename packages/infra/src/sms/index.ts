import type { SmsMessage, SmsSender, SmsTemplate } from "@numen/kernel";
import * as tencentcloud from "tencentcloud-sdk-nodejs-sms";

/**
 * 开发用：不真发短信，把内容打印到日志。
 * 短信签名审核下来之前，注册流程用它走通；验证码在服务端日志里看。
 */
export class ConsoleSmsSender implements SmsSender {
  constructor(private readonly log: (line: string) => void = (l) => console.info(l)) {}

  async send(message: SmsMessage) {
    this.log(`[sms:console] to=${message.to} template=${message.template} params=${JSON.stringify(message.params)}`);
    return {};
  }
}

export interface TencentSmsConfig {
  secretId: string;
  secretKey: string;
  region: string;
  sdkAppId: string;
  signName: string;
  /** 逻辑模板名 → 腾讯云模板 ID */
  templates: Record<SmsTemplate, string>;
}

/** 腾讯云短信。签名、模板 ID 都来自配置，业务代码里不出现。 */
export class TencentSmsSender implements SmsSender {
  private readonly client: InstanceType<typeof tencentcloud.sms.v20210111.Client>;

  constructor(private readonly config: TencentSmsConfig) {
    this.client = new tencentcloud.sms.v20210111.Client({
      credential: { secretId: config.secretId, secretKey: config.secretKey },
      region: config.region,
      profile: { httpProfile: { reqTimeout: 10 } },
    });
  }

  async send(message: SmsMessage) {
    const res = await this.client.SendSms({
      PhoneNumberSet: [message.to],
      SmsSdkAppId: this.config.sdkAppId,
      SignName: this.config.signName,
      TemplateId: this.config.templates[message.template],
      TemplateParamSet: [...message.params],
    });
    const status = res.SendStatusSet?.[0];
    if (status?.Code !== "Ok") {
      throw new Error(`腾讯云短信发送失败：${status?.Code ?? "no_status"} ${status?.Message ?? ""}`.trim());
    }
    return { providerMessageId: status.SerialNo };
  }
}
