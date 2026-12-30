import { isAbsolute } from "node:path";
import { z } from "zod";

/**
 * 所有配置都从环境变量读，启动时一次性校验，缺了或格式不对直接启动失败，
 * 不会等到半夜第一条短信发不出去才发现。
 */
const optional = z.string().optional();

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    /** 站点对外地址，用在邮件链接和 Cookie 校验里，如 https://numenai.cn */
    SITE_URL: z.url().default("http://localhost:3000"),
    /** 读取客户端真实 IP、源端口的请求头，必须由我们自己的代理设置（会覆盖客户端传来的值）。不配端口就不记 */
    CLIENT_IP_HEADER: z.string().default("x-forwarded-for"),
    CLIENT_PORT_HEADER: optional,
    VERIFICATION_CODE_SECRET: z.string().min(32, "至少 32 个字符，用 openssl rand -base64 48 生成"),
    AUTH_SECRET: z.string().min(32, "至少 32 个字符，用 openssl rand -base64 48 生成"),

    /** 腾讯云 API 密钥，短信、邮件、对象存储共用 */
    TENCENT_SECRET_ID: optional,
    TENCENT_SECRET_KEY: optional,

    SMS_PROVIDER: z.enum(["console", "tencent"]).default("console"),
    TENCENT_SMS_REGION: z.string().default("ap-guangzhou"),
    TENCENT_SMS_APP_ID: optional,
    TENCENT_SMS_SIGN_NAME: optional,
    /** 验证码短信模板 ID，按用途各一个（文案见腾讯云控制台「正文模板管理」） */
    TENCENT_SMS_TEMPLATE_SIGN_IN_CODE: optional,
    TENCENT_SMS_TEMPLATE_RESET_PASSWORD_CODE: optional,
    TENCENT_SMS_TEMPLATE_CHANGE_PHONE_CODE: optional,

    EMAIL_PROVIDER: z.enum(["console", "tencent"]).default("console"),
    TENCENT_SES_REGION: z.string().default("ap-guangzhou"),
    /** 发件人，如 `言出法随 <noreply@mail.numenai.cn>` */
    EMAIL_FROM: optional,
    TENCENT_SES_TEMPLATE_VERIFICATION_CODE: z.coerce.number().int().optional(),
    TENCENT_SES_TEMPLATE_EMAIL_VERIFICATION: z.coerce.number().int().optional(),

    /** 敏感词表的绝对路径（不进仓库，放在服务器上）；不填就不做敏感词检查 */
    MODERATION_KEYWORDS_FILE: optional,

    /** 资源包等文件放哪：local 是本机目录（开发用），cos 是腾讯云对象存储（线上） */
    STORAGE_PROVIDER: z.enum(["local", "cos"]).default("local"),
    /** 绝对路径：web 和 worker 的工作目录不同，相对路径会指到两个地方 */
    STORAGE_LOCAL_DIR: optional,
    /** COS 存储桶（如 numen-1250000000）和地域（如 ap-shanghai） */
    COS_BUCKET: optional,
    COS_REGION: z.string().default("ap-shanghai"),
    /** 文件对外的地址前缀（CDN），如 https://files.numenai.cn；不填就由应用转发 */
    STORAGE_PUBLIC_BASE_URL: z.url().optional(),
    /** 社区文件使用 CDN 时必须签名（EdgeOne 鉴权方式 A）。模组本体使用独立的静态存储。 */
    STORAGE_URL_SIGN_KEY: optional,

    /**
     * 站方自己发布的静态文件（模组 jar）：local 是本机目录 STORAGE_LOCAL_DIR/static（开发用），cos 是静态资源桶（线上）。
     * 和用户上传的文件分开：这里的文件公开下载、不签名、内容不变（ADR site 0004、releases 0001）
     */
    STATIC_STORAGE_PROVIDER: z.enum(["local", "cos"]).default("local"),
    /** 静态资源桶，如 numen-static-1250000000，地域同 COS_REGION */
    STATIC_COS_BUCKET: optional,
    /** 静态文件对外的地址前缀，如 https://static.numenai.cn；不填就由应用转发 */
    STATIC_PUBLIC_BASE_URL: z.url().optional(),
    /** 发给上传方的直传地址走 COS 全球加速域名（桶要先开全球加速） */
    STATIC_UPLOAD_ACCELERATE: z.stringbool().default(false),

    /**
     * 模组发版入口（/api/mod-releases）认谁：none 是不开放（本地开发），github 是模组仓库工作流的 GitHub OIDC 令牌。
     * 只认 RELEASE_GITHUB_REPOSITORY_ID 这个仓库（数字 ID）的下面两个工作流，令牌的受众是 SITE_URL
     */
    RELEASE_PUBLISHER: z.enum(["none", "github"]).default("none"),
    RELEASE_GITHUB_REPOSITORY_ID: optional,
    /** 发正式渠道（release、beta、alpha）的工作流，如 Dwinovo/minecraft-numen/.github/workflows/publish.yml */
    RELEASE_GITHUB_WORKFLOW: optional,
    /** 登记实时构建的工作流，只认 push 触发的运行，如 Dwinovo/minecraft-numen/.github/workflows/build.yml；不给就不收实时构建 */
    RELEASE_GITHUB_BUILD_WORKFLOW: optional,

    /**
     * 数据库备份的异地副本：none 是只留在服务器上（本地开发），cos 是 worker 把 BACKUP_DIR 里新导出的备份传到 COS_BACKUP_BUCKET。
     * 那个桶开了版本控制和 30 天自动删除，网站的密钥对它只有写入权限，删不掉也读不到。
     */
    BACKUP_UPLOAD_PROVIDER: z.enum(["none", "cos"]).default("none"),
    BACKUP_DIR: z.string().default("/backups"),
    COS_BACKUP_BUCKET: optional,

    /** 发短信前的人机验证：none 是不验证（本地开发），tencent 是腾讯云验证码，aliyun 是阿里云验证码 2.0 */
    HUMAN_CHECK_PROVIDER: z.enum(["none", "tencent", "aliyun"]).default("none"),
    TENCENT_CAPTCHA_APP_ID: optional,
    TENCENT_CAPTCHA_APP_SECRET_KEY: optional,
    /** 阿里云 RAM 用户的 AccessKey（只给验证码校验权限） */
    ALIYUN_ACCESS_KEY_ID: optional,
    ALIYUN_ACCESS_KEY_SECRET: optional,
    /** 阿里云验证码 2.0：场景 ID、身份标（控制台「场景管理」「概览」里） */
    ALIYUN_CAPTCHA_SCENE_ID: optional,
    ALIYUN_CAPTCHA_PREFIX: optional,

    /** 发布后刷新哪个 CDN：none 是没有 CDN（本地开发），edgeone 是腾讯云 EdgeOne */
    CDN_PROVIDER: z.enum(["none", "edgeone"]).default("none"),
    /** EdgeOne 站点 ID，如 zone-xxxx */
    EDGEONE_ZONE_ID: optional,
    /** 要刷新的域名，逗号分隔，如 numenai.cn,www.numenai.cn */
    CDN_PURGE_HOSTS: optional,
  })
  .superRefine((env, ctx) => {
    // 选了某个服务商，就必须填它需要的配置
    const required: [boolean, readonly (keyof typeof env)[]][] = [
      [
        env.SMS_PROVIDER === "tencent" ||
          env.EMAIL_PROVIDER === "tencent" ||
          env.STORAGE_PROVIDER === "cos" ||
          env.STATIC_STORAGE_PROVIDER === "cos" ||
          env.BACKUP_UPLOAD_PROVIDER === "cos" ||
          env.CDN_PROVIDER === "edgeone" ||
          env.HUMAN_CHECK_PROVIDER === "tencent",
        ["TENCENT_SECRET_ID", "TENCENT_SECRET_KEY"],
      ],
      [
        env.SMS_PROVIDER === "tencent",
        [
          "TENCENT_SMS_APP_ID",
          "TENCENT_SMS_SIGN_NAME",
          "TENCENT_SMS_TEMPLATE_SIGN_IN_CODE",
          "TENCENT_SMS_TEMPLATE_RESET_PASSWORD_CODE",
          "TENCENT_SMS_TEMPLATE_CHANGE_PHONE_CODE",
        ],
      ],
      [
        env.EMAIL_PROVIDER === "tencent",
        ["EMAIL_FROM", "TENCENT_SES_TEMPLATE_VERIFICATION_CODE", "TENCENT_SES_TEMPLATE_EMAIL_VERIFICATION"],
      ],
      [env.STORAGE_PROVIDER === "local" || env.STATIC_STORAGE_PROVIDER === "local", ["STORAGE_LOCAL_DIR"]],
      [env.STORAGE_PROVIDER === "cos", ["COS_BUCKET"]],
      [env.STORAGE_PROVIDER === "cos" && !!env.STORAGE_PUBLIC_BASE_URL, ["STORAGE_URL_SIGN_KEY"]],
      [env.STATIC_STORAGE_PROVIDER === "cos", ["STATIC_COS_BUCKET"]],
      [env.RELEASE_PUBLISHER === "github", ["RELEASE_GITHUB_REPOSITORY_ID", "RELEASE_GITHUB_WORKFLOW"]],
      [env.BACKUP_UPLOAD_PROVIDER === "cos", ["COS_BACKUP_BUCKET"]],
      [env.CDN_PROVIDER === "edgeone", ["EDGEONE_ZONE_ID", "CDN_PURGE_HOSTS"]],
      [env.HUMAN_CHECK_PROVIDER === "tencent", ["TENCENT_CAPTCHA_APP_ID", "TENCENT_CAPTCHA_APP_SECRET_KEY"]],
      [
        env.HUMAN_CHECK_PROVIDER === "aliyun",
        ["ALIYUN_ACCESS_KEY_ID", "ALIYUN_ACCESS_KEY_SECRET", "ALIYUN_CAPTCHA_SCENE_ID", "ALIYUN_CAPTCHA_PREFIX"],
      ],
    ];
    if (
      env.STORAGE_PROVIDER === "cos" &&
      env.STORAGE_PUBLIC_BASE_URL &&
      !env.STORAGE_PUBLIC_BASE_URL.startsWith("https://")
    ) {
      ctx.addIssue({ code: "custom", path: ["STORAGE_PUBLIC_BASE_URL"], message: "社区资源下载地址必须使用 HTTPS" });
    }
    if (env.STORAGE_LOCAL_DIR && !isAbsolute(env.STORAGE_LOCAL_DIR)) {
      ctx.addIssue({ code: "custom", path: ["STORAGE_LOCAL_DIR"], message: "必须是绝对路径" });
    }
    for (const [active, keys] of required) {
      if (!active) continue;
      for (const key of keys) {
        if (env[key] === undefined || env[key] === "") {
          ctx.addIssue({ code: "custom", path: [key], message: "当前选择的服务商需要这项配置" });
        }
      }
    }
  });

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`环境变量配置有误：\n${lines.join("\n")}`);
  }
  return parsed.data;
}
