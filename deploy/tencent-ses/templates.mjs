// 腾讯云邮件推送的模板原文。模板要审核，而且审核要求链接域名写死，所以链接是固定网址 + {{token}}；
// 路径必须和网站路由一致（/reset-password、/api/auth/verify-email），改路由时这里一起改、重新提交审核。
//
// 生成 tccli 用的 JSON：node deploy/tencent-ses/templates.mjs <输出目录>
// 新建：tccli ses CreateEmailTemplate --region ap-guangzhou --cli-input-json file://<输出目录>/password_reset.json
// 修改：在 JSON 里加上 "TemplateID": <ID>，用 UpdateEmailTemplate
// 审核通过后把模板 ID 填进 TENCENT_SES_TEMPLATE_PASSWORD_RESET / TENCENT_SES_TEMPLATE_EMAIL_VERIFICATION。
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SITE = "https://numenai.cn";

const page = (
  title,
  body,
) => `<!doctype html><html lang="zh-CN"><body style="margin:0;padding:32px 16px;background:#f7f8f8;font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;color:#0a0a0b">
<div style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e5e7ea;border-radius:16px;padding:32px">
<div style="font-size:14px;color:#3e9f33;font-weight:600">言出法随 Numen</div>
<h1 style="font-size:20px;margin:16px 0">${title}</h1>
${body}
<p style="margin-top:32px;font-size:12px;color:#5f6570">这封邮件由系统自动发送，请不要直接回复。</p>
</div></body></html>`;

const button = (
  href,
  label,
) => `<p style="margin:24px 0"><a href="${href}" style="display:inline-block;background:#0a0a0b;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-size:14px">${label}</a></p>
<p style="font-size:13px;color:#5f6570;word-break:break-all">按钮打不开的话，复制这个链接到浏览器：<br>${href}</p>`;

const resetUrl = `${SITE}/reset-password?token={{token}}`;
const verifyUrl = `${SITE}/api/auth/verify-email?token={{token}}&amp;callbackURL=%2F`;

export const templates = {
  password_reset: {
    name: "重设密码",
    html: page(
      "重设密码",
      `<p style="font-size:14px;line-height:1.7">你正在重设言出法随账号的密码，点击下面的按钮设置新密码。链接 {{minutes}} 分钟内有效，只能使用一次。</p>${button(resetUrl, "设置新密码")}<p style="font-size:13px;color:#5f6570">如果不是你本人操作，请忽略这封邮件，你的密码不会改变。</p>`,
    ),
    text: `你正在重设言出法随账号的密码，打开下面的链接设置新密码：\n\n${resetUrl}\n\n链接 {{minutes}} 分钟内有效，只能使用一次。\n如果不是你本人操作，请忽略这封邮件，你的密码不会改变。`,
  },
  email_verification: {
    name: "验证邮箱",
    html: page(
      "验证邮箱",
      `<p style="font-size:14px;line-height:1.7">点击下面的按钮，验证这是你在言出法随使用的邮箱。</p>${button(verifyUrl, "验证邮箱")}<p style="font-size:13px;color:#5f6570">如果不是你本人操作，请忽略这封邮件。</p>`,
    ),
    text: `打开下面的链接，验证这是你在言出法随使用的邮箱：\n\n${verifyUrl.replace("&amp;", "&")}\n\n如果不是你本人操作，请忽略这封邮件。`,
  },
};

const out = process.argv[2];
if (out) {
  mkdirSync(out, { recursive: true });
  for (const [key, t] of Object.entries(templates)) {
    const json = {
      TemplateName: t.name,
      TemplateContent: { Html: Buffer.from(t.html).toString("base64"), Text: Buffer.from(t.text).toString("base64") },
    };
    writeFileSync(join(out, `${key}.json`), JSON.stringify(json, null, 2));
  }
  console.info(`已生成到 ${out}`);
}
