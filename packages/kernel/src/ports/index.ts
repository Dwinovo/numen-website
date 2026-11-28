/**
 * 基础设施端口：模块只依赖这些接口，具体实现（Redis、腾讯云……）在 @numen/infra，
 * 由应用的组装入口注入。换实现、写测试、拆服务都只动组装入口。
 */

/** 带过期时间的键值存储（Redis 实现）。键由调用方加模块前缀，如 `identity:...`。 */
export interface TtlStore {
  get(key: string): Promise<string | null>;
  /** 原子地读出并删除，一次性令牌用。 */
  getAndDelete(key: string): Promise<string | null>;
  /** 不给 ttlSeconds 就不过期。 */
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
  /** 原子加一并返回新值；键不存在时从 0 开始，并设置过期时间。 */
  increment(key: string, ttlSeconds: number): Promise<number>;
}

export interface RateLimitRule {
  /** 窗口内最多允许几次 */
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  /** 不允许时，还要等多少秒 */
  retryAfterSeconds: number;
}

/** 限流器：固定窗口计数。 */
export interface RateLimiter {
  consume(key: string, rule: RateLimitRule): Promise<RateLimitResult>;
}

/**
 * 短信发送。`template` 是业务里的逻辑模板名（如 `verification_code`），
 * 服务商的签名和模板 ID 由适配器按配置映射，业务代码里不出现。
 */
export interface SmsMessage {
  /** E.164 格式，如 +8613800138000 */
  to: string;
  template: SmsTemplate;
  params: readonly string[];
}

export type SmsTemplate = "verification_code";

export interface SmsSender {
  send(message: SmsMessage): Promise<{ providerMessageId?: string }>;
}

/** 邮件发送。内容由 notification 模块拼好，适配器只管投递。 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<{ providerMessageId?: string }>;
}
