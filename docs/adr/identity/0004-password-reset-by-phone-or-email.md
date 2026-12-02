# 0004 找回密码支持短信验证码和邮件链接，在登录卡片的背面完成

- 状态：已接受，已落地；邮件方式被 [0005](0005-email-verification-codes.md) 修订（改成验证码）
- 日期：2026-12-02（用户拍板）
- 另见：[0003](0003-sign-in-by-phone-or-email.md)（登录用例和服务端插件）；`docs/设计-v0.2.md` 第五节

## 背景

找回密码原来只有一种：在 `/forgot-password` 页面填邮箱，收一封重设链接，点开到 `/reset-password` 页面设置新密码（Better Auth 自带的流程）。登录已经支持手机号（0003），注册时手机号必填、验证过，用户要求找回密码也能用手机验证码；界面上不要单独的页面，做成登录卡片翻到背面：先选方式，再重设。

限制：腾讯云邮件模板要求链接域名写死，过审的重设密码模板里写的是 `https://numenai.cn/reset-password?token={{token}}`，改路径要重新提交审核。

比较过邮件方式要不要改成发验证码（和短信一样在卡片里输入）：要新建邮件模板、等审核，还要把现有的手机验证码做成能发邮件的通用验证码；邮件链接是 Better Auth 自带的流程、模板已过审，点开链接落在同一张卡片上，体验差别不大。

## 决定

- **两种方式**：
  - **短信验证码**：手机号 + 验证码 + 新密码，一步完成。identity 的用例 `resetPasswordWithPhoneCode`（`POST /api/identity/password-reset/phone`）：验证码用途 `reset_password`（发码要求号码已经注册，和登录一样），核对后经服务端插件写入新密码。
  - **邮件链接**：照旧用 Better Auth 的 `request-password-reset` / `reset-password`。
- **服务端插件改名、加一个端点**：0003 的 `sessionIssuer` 改名为 `identityServerEndpoints`（id `numen-identity-server`），除了 `issueSession` 再加 `resetPasswordFor`：按 Better Auth 的密码长度配置检查，先撤销这个账号所有的会话（`revokeSessionsOnPasswordReset`），再写入新密码的哈希，和它自带的邮件找回做的事一样。仍然只在服务端能调（`serverOnly`）。Better Auth 自己的 `resetCredentialPassword` 不是公开导出的，所以用它插件接口里的 `internalAdapter`（`deleteUserSessions`、`updatePassword`）。
- **两种方式都记一条 `identity.password_reset`**（payload 里带 `method: phone | email`）：短信的由用例记；邮件的用 Better Auth 的 `onPasswordReset` 钩子记。
- **界面在登录卡片的背面**（`AuthSwitch` 的第三面 `reset`）：登录表单里点「忘记密码？」整张卡片绕竖轴翻过去；背面先选「手机验证码 / 邮箱链接」，再填表；完成后「去登录」翻回正面。站内弹窗和独立页面是同一张卡片。
- **`/forgot-password` 页面去掉**；`/reset-password` 保留为卡片翻到背面的独立地址，也是邮件链接的落点（带 `token` 时背面直接是「设置新密码」）。独立页面上切换时地址跟着换（`/login`、`/register`、`/reset-password`），离开背面时去掉地址里的 `token`。
- 「手机号 + 获取验证码 + 验证码」和「新密码 + 再输一次」各做成一个组件，登录、注册、找回密码共用。

## 后果

- 短信找回和短信登录一样依赖短信服务：线上短信签名报备完成之前（`SMS_PROVIDER=console`），短信方式发不出验证码，只能用邮件链接。
- 邮件链接的地址由邮件模板决定，以后要改落点路径得先改模板、等审核。
- 重设密码后所有设备上的登录都会退出（两种方式一样），要用新密码重新登录。
