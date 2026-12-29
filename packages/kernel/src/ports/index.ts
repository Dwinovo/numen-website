import type { ClientInfo } from "../client";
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
 * 短信发送。`template` 是业务里的逻辑模板名（如 `sign_in_code`），
 * 服务商的签名和模板 ID 由适配器按配置映射，业务代码里不出现。
 */
export interface SmsMessage {
  /** E.164 格式，如 +8613800138000 */
  to: string;
  template: SmsTemplate;
  params: readonly string[];
}

/**
 * 验证码短信写明用途（登录、找回密码、换绑），收到的人知道自己在做什么，被人冒用时也看得出来；
 * 所以按文案分模板，登录和注册共用一条（「您正在登录或注册……」）。参数都是 [验证码, 有效分钟数]。
 */
export type SmsTemplate = "sign_in_code" | "reset_password_code" | "change_phone_code";

export interface SmsSender {
  send(message: SmsMessage): Promise<{ providerMessageId?: string }>;
}

/**
 * 邮件发送。服务商有模板（腾讯云要求正文模板先审核）就按 template + params 发，
 * 适配器按配置映射成服务商的模板 ID；没有模板的渠道（开发时打印、以后的 SMTP）用 text。
 */
export interface EmailMessage {
  to: string;
  subject: string;
  template: EmailTemplate;
  params: Readonly<Record<string, string>>;
  /** 同一封邮件的纯文本全文 */
  text: string;
}

export type EmailTemplate = "verification_code" | "email_verification";

export interface EmailSender {
  send(message: EmailMessage): Promise<{ providerMessageId?: string }>;
}

/**
 * 对象存储：资源包、头像等文件。key 由调用方加模块前缀，如 `catalog/packages/...`。
 * 现在是本机目录，上线换腾讯云 COS + CDN，业务代码不动。
 */
export interface StoredObject {
  body: Uint8Array;
  contentType: string;
}

export interface ObjectStorage {
  /**
   * immutable：内容永不改变（如带哈希的资源包），CDN 可以永久缓存；
   * downloadName：浏览器下载时保存成的文件名（对象 key 是哈希，不适合直接当文件名）
   */
  put(
    key: string,
    body: Uint8Array,
    options: { contentType: string; immutable?: boolean; downloadName?: string },
  ): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  /** 删掉一个对象；不存在也不报错 */
  delete(key: string): Promise<void>;
  /**
   * 浏览器能直接访问的地址（CDN），可能带有时效的签名，每次下载现取；
   * 返回 null 表示没有公开地址，由应用自己读出来转发
   */
  publicUrl(key: string): string | null;
}

/**
 * 直传：给调用方一个有时效的地址，让它把文件直接 PUT 进对象存储，不经过网站服务器
 * （大文件、跨境的上传方，比如 GitHub Actions 发版）。只签发地址，不读不写；传上来的东西由业务代码再读回来核对
 */
export interface DirectUpload {
  /** key 的 PUT 地址，expiresSeconds 秒内有效 */
  uploadUrl(key: string, expiresSeconds: number): string;
}

/**
 * 机器调用方（CI 流水线）的身份：调用方带着外部签发的短期凭证（GitHub Actions 的 OIDC 令牌），
 * 实现核对签名、受众，以及是不是允许的那个仓库的那几条流水线之一；不认识就返回 null。
 * 业务接口只看核对出来的流水线、触发方式、分支和提交，不认识具体是哪家 CI
 */
export interface CiCaller {
  /** 哪条流水线，和配置里允许的写法一样（GitHub 是「仓库/.github/workflows/文件」） */
  workflow: string;
  /** 这次运行是怎么触发的，如 push、workflow_dispatch、pull_request */
  event: string;
  /** 流水线跑在哪条分支上；不是分支（tag、PR）为 null */
  branch: string | null;
  commit: string;
  /** 这次运行的网址，记进操作日志 */
  run: string;
}

export interface CiVerifier {
  verify(token: string): Promise<CiCaller | null>;
}

/**
 * 内容检查：敏感词表、腾讯云内容安全、以后的 AI 审核都是它的实现。
 * 审核流水线按顺序跑注册了的检查器，不关心具体是哪家。
 */
export interface ScanText {
  /** 这段文字来自哪里，如「标题」「SKILL.md」，写进审核记录给审核员看 */
  source: string;
  text: string;
}

export type ScanVerdict = "pass" | "flag" | "reject";

export interface ScanResult {
  /** pass：没问题；flag：交给人工重点看；reject：直接拒绝 */
  verdict: ScanVerdict;
  /** 给审核员（和被拒时给作者）看的原因 */
  reasons: string[];
}

export interface ContentScanner {
  /** 稳定的标识，写进审核记录，如 `keywords` */
  readonly key: string;
  readonly label: string;
  scan(texts: readonly ScanText[]): Promise<ScanResult>;
}

/**
 * CDN：发布新版本后让边缘节点丢掉缓存的旧页面（旧页面引用的脚本在新版本里已经不存在）；
 * 删掉的文件（撤回的模组版本）按网址刷新，不然边缘节点还会按永久缓存继续发
 */
export interface CdnPurger {
  purgeAll(): Promise<void>;
  purgeUrls(urls: readonly string[]): Promise<void>;
}

/**
 * 人机验证：花钱或容易被刷的操作（发短信）之前，确认点按钮的是真人。
 * 服务端给浏览器一个挑战（challenge），浏览器按它做完验证，把凭证（proof）随请求提交，服务端交给实现核对。
 * 挑战和凭证里有什么由实现决定（腾讯云验证码是 appId 和 ticket、randstr），流程代码只原样转交，不认识具体服务商。
 */
export interface HumanChallenge {
  /** 浏览器据此选用哪种验证组件，如 `tencent` */
  readonly provider: string;
  readonly params: Readonly<Record<string, string>>;
}

export type HumanProof = Readonly<Record<string, string>>;

export interface HumanVerifier {
  /** 给浏览器出一道验证（每次新出，可能带有时效的参数）；null 表示不需要（本地开发） */
  challenge(): HumanChallenge | null;
  /** 核对凭证是不是这个访客刚做验证拿到的 */
  verify(proof: HumanProof, client: ClientInfo): Promise<boolean>;
}
