# 0005 邮箱也发验证码：验证码按联系方式（手机号 / 邮箱）统一，找回密码不再用邮件链接

- 状态：已接受，已落地（验证码邮件模板待提交审核）
- 日期：2026-12-02（用户拍板）
- 修订：[0004](0004-password-reset-by-phone-or-email.md)（邮件方式从链接改成验证码）
- 另见：`docs/设计-v0.2.md` 第五节；`deploy/tencent-ses/templates.mjs`

## 背景

0004 里找回密码的邮件方式沿用 Better Auth 的重设链接，因为模板已经过审、不用改后台。用户决定邮箱也发验证码：

- 两种方式一模一样（填联系方式 → 获取验证码 → 填验证码和新密码），都在登录卡片背面一步完成，不用跳出去点链接再回来；
- 在电脑上找回密码、在手机上看邮件时，链接会在手机上打开，验证码可以抄回电脑；
- 用户要求不要特化：邮箱不是手机号之外的一条特殊路径，而是验证码的另一种联系方式。

## 决定

- **验证码服务按联系方式统一**（`verification-codes.ts`，原 `phone-verification.ts`）：`sendCode(channel, 地址, 用途, …)` / `verifyCode(channel, 地址, 用途, 验证码)`，`channel` 是 `phone | email`。规则对每种联系方式一样（5 分钟有效、错 5 次作废、只存 HMAC 摘要、按地址 60 秒 1 次 / 1 小时 5 次 / 1 天 10 次、按 IP 1 小时 20 次（所有联系方式合计）、发之前人机验证）；不同的只有地址怎么规范化（`contact.ts`：手机号成 E.164、邮箱成小写）和怎么发出去（组装时每种联系方式接一个发送函数：手机号发短信、邮箱发邮件）。
- **账号模块按表决定能发什么**：`CODE_RULES`（联系方式 × 用途 → 发码前对地址的要求）。现在是手机号：注册、换绑（号码没被用过）、登录、找回密码（号码已注册）；邮箱：找回密码（邮箱已注册）。表里没有的组合不发。按联系方式找账号也是一张表（`userIdBy`）。
- **用例和接口不分联系方式**：`requestCode`（`POST /api/identity/codes`）、`signInWithCode`（`POST /api/identity/sign-in/code`）、`resetPassword`（`POST /api/identity/password-reset`），参数都是「联系方式 + 地址 + 验证码」。原来手机号专用的 `phone-code`、`sign-in/phone-code`、`password-reset/phone` 接口去掉。以后要支持邮箱验证码登录，只要在 `CODE_RULES` 里加一行。
- **前端同样按联系方式**：每种联系方式的图标、占位文字、输入框属性、什么时候能点「获取验证码」在 `components/auth/contacts.ts` 一处；验证码输入框（`CodeFields`）、发码的 hook（`useVerificationCode`）、找回密码的两种方式都从这里取。服务端错误按联系方式落到对应的框（注册表单里另有邮箱框，邮箱格式错误不会被手机号的验证码框抢走）。
- **去掉 Better Auth 的邮件链接找回**：`/request-password-reset`、`/reset-password` 加进 `disabledPaths`，删掉 `sendResetPassword` 和 `onPasswordReset`；`/reset-password` 页面只是登录卡片翻到背面的地址，不再接收令牌。`identity.password_reset` 事件由 `resetPassword` 用例记，`method` 是联系方式。
- **邮件模板换成通用的验证码模板**（`verification_code`：只有验证码和有效期，和短信一样不写用途），配置项 `TENCENT_SES_TEMPLATE_PASSWORD_RESET` 换成 `TENCENT_SES_TEMPLATE_VERIFICATION_CODE`。原来过审的重设密码模板（72348）不再使用。

## 后果

- 线上要发邮箱验证码，得先提交 `verification_code` 模板、等腾讯云审核，再把模板 ID 填进生产配置；在那之前生产环境的配置检查会因为缺这个 ID 而失败（`EMAIL_PROVIDER=tencent` 时它是必填项），所以这次改动要等模板过审、配置填好后再部署。本地开发用 `EMAIL_PROVIDER=console`，验证码打印在日志里。
- Redis 里验证码和限频的键名带上了联系方式，部署时正在有效期内的验证码会失效（最多 5 分钟），重新获取即可。
- 注册接口的邮箱格式改由 identity 检查（`normalizeEmail`），和其他地方用同一个规则，错误码 `identity.email_invalid`。
