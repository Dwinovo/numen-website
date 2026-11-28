import { z } from "zod";

/**
 * 所有配置都从环境变量读，启动时一次性校验，缺了或格式不对直接启动失败，
 * 不会等到半夜第一条短信发不出去才发现。
 */
const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    VERIFICATION_CODE_SECRET: z.string().min(32, "至少 32 个字符，用 openssl rand -base64 48 生成"),

    SMS_PROVIDER: z.enum(["console", "tencent"]).default("console"),
    TENCENT_SECRET_ID: z.string().optional(),
    TENCENT_SECRET_KEY: z.string().optional(),
    TENCENT_SMS_REGION: z.string().default("ap-guangzhou"),
    TENCENT_SMS_APP_ID: z.string().optional(),
    TENCENT_SMS_SIGN_NAME: z.string().optional(),
    TENCENT_SMS_TEMPLATE_VERIFICATION_CODE: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.SMS_PROVIDER !== "tencent") return;
    for (const key of [
      "TENCENT_SECRET_ID",
      "TENCENT_SECRET_KEY",
      "TENCENT_SMS_APP_ID",
      "TENCENT_SMS_SIGN_NAME",
      "TENCENT_SMS_TEMPLATE_VERIFICATION_CODE",
    ] as const) {
      if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: "SMS_PROVIDER=tencent 时必填" });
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
