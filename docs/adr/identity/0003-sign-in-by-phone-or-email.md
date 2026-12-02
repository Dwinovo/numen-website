# 0003 登录支持短信验证码和「邮箱或手机号 + 密码」，邮箱照样必填

- 状态：已接受，已落地
- 日期：2026-12-02（用户拍板）
- 另见：`docs/设计-v0.2.md` 第五节；Better Auth 文档[插件](https://www.better-auth.com/docs/concepts/plugins)、[手机号插件](https://www.better-auth.com/docs/plugins/phone-number)

## 背景

注册时手机号已经必填、验证过、一号一账号（11-28），但登录只能用邮箱 + 密码。国内用户习惯用手机号登录，也习惯短信验证码登录（B 站、知乎都是这两种）。

讨论过邮箱还有没有必要：

- 邮箱现在是找回密码的唯一渠道；国内手机号停用后会被运营商回收、转给别人，只认手机号的话新机主收到验证码就能登进来，邮箱是一条不依赖手机号的证明；发件域名 `mail.numenai.cn` 已经配好，以后的通知走它。
- Better Auth 的账号必须有唯一的邮箱。邮箱改成选填就得给没填的人生成占位邮箱（官方手机号插件就是这么做的），往数据里塞假数据，之后发邮件、显示邮箱的地方都要先判断是不是占位的。

比较过的做法：

- **Better Auth 官方手机号插件**（`phoneNumber`）：自带手机号 + 密码、验证码登录。但它把手机号存在 `user` 表（`phoneNumber`），我们的手机号在 `profile` 表、有自己的验证码（HMAC 摘要、人机验证、按号码和 IP 限频）。用它就得把手机号搬一份到 `user` 表、两套验证码并存，成了两个来源。
- **自己写一个对外的 Better Auth 登录端点**：照 `username` 插件的写法核对密码、建会话。密码核对要把 Better Auth 内部的流程抄一遍。
- **登录做成 identity 的用例，签发会话交给 Better Auth**：和注册一样。用例负责限频、把账号换成邮箱、核对验证码；密码照样由 Better Auth 自带的 `signInEmail` 核对；只有「验证码已核对、给这个账号发会话」这一步要 Better Auth 来做。

## 决定

- **邮箱照样必填**，作为找回密码和通知的渠道、防手机号被回收的保险。登录以手机号为主，邮箱也能用。
- **两种登录方式**，都是 identity 的用例，接口层各一个路由：
  - `POST /api/identity/sign-in`：账号（含「@」的当邮箱，否则当手机号）+ 密码。手机号先换成账号的邮箱，再交给 Better Auth 的 `signInEmail`。账号不存在和密码不对都说「账号或密码不正确」。
  - `POST /api/identity/sign-in/phone-code`：手机号 + 短信验证码（用途 `login`）。验证码照用现有的 `phoneVerification`（人机验证、限频、错 5 次作废）。
- **发登录验证码要求号码已经注册**，没注册直接说「这个手机号还没有注册」，不发短信（省钱，也免得收到验证码才发现用不了）。各用途对号码的要求写成一张表：注册、换绑要求没被用过，登录要求已注册。
- **签发会话用一个只在服务端能调的 Better Auth 插件**（`sessionIssuer`，`createAuthEndpoint.serverOnly`）：用例核对完验证码后经 `auth.api.issueSession` 让 Better Auth 建会话、写签名 Cookie。这个端点 HTTP 上访问不到；会话照常经过 `databaseHooks`（封禁、注册没走完、系统账号不能登录，登录写操作日志）。
- **登录限频由用例自己做**：同一个 IP 10 分钟 30 次、同一个账号 10 分钟 10 次。经 `auth.api` 直接调用时 Better Auth 自带的限频不起作用。

## 后果

- 前端登录框分「密码登录 / 验证码登录」两种；密码登录的账号框写「邮箱或手机号」。登录不再直接调 Better Auth 的 `/api/auth/sign-in/email`。
- Better Auth 自带的 `/api/auth/sign-in/email` 还开着（注册用例在服务端用它登录），从浏览器直接调也能用，只是不经过我们的限频，只有 Better Auth 自己的（每分钟 5 次）。
- 找回密码仍只走邮箱；以后要加短信找回，再按这套写一条新的用例。
- 被封禁等「不让登录」的情况，Better Auth 抛的错误在用例里换成 `identity.user_banned` 这类 AppError，接口按 403 返回、前端显示原因。
