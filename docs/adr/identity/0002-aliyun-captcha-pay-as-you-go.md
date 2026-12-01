# 0002 人机验证换成阿里云验证码 2.0 按量版，腾讯云的实现留着

- 状态：已接受，已落地
- 日期：2026-12-01（用户拍板）
- 修订：[0001](0001-human-check-port-tencent-captcha.md)（服务商）
- 另见：`docs/设计-v0.2.md` 第五节；阿里云文档[计费](https://help.aliyun.com/zh/captcha/captcha2-0/billing)、[服务端接入](https://help.aliyun.com/zh/captcha/captcha2-0/user-guide/server-access)、[RAM 授权](https://help.aliyun.com/zh/captcha/captcha2-0/user-guide/authorize-a-ram-user-to-access-alibaba-cloud-captcha)

## 背景

腾讯云验证码的免费套餐 12-08 到期。按它的[购买指南](https://cloud.tencent.com/document/product/1110/95040)和[计费说明](https://cloud.tencent.com.cn/document/product/1110/36826)：

- 不能直接开后付费，必须先买套餐包；最小的是 3 万次 300 元/年，到期作废、不能续。
- 我们只在发短信前用，估计一年几千次，300 元基本用不完。

比较过的其他做法：

- **阿里云验证码 2.0 按量版**：中国内地 0.005 元/次，每天结算，没有月费和最低消费；前 3 个场景免费。代价是多管一家云账号。
- **自建工作量证明（如 ALTCHA）**：不花钱、不依赖厂商，但只能提高脚本的成本，挡不住专门砸钱的攻击。
- **Cloudflare Turnstile**：免费，但国内访问不稳定。

用户不要求绑死腾讯云，阿里云可以接受；阿里云账号用工作室的企业认证账号（北流市炬行软件开发工作室）。

## 决定

- **线上换成阿里云验证码 2.0 按量版，V3 架构，中国内地**。浏览器用身份标（prefix）和场景 ID 弹出验证，得到 `captchaVerifyParam`；
  服务端用官方 SDK `@alicloud/captcha20230305` 调 `VerifyIntelligentCaptcha`，`VerifyResult` 为 true 才算过。场景 ID 由服务端指定，前端换不了场景。
- **服务端密钥用专门的 RAM 用户 `numen-web`**，只挂自定义策略 `numen-captcha-verify`（`yundun-afs:VerifyCaptcha`，官方文档给的最小权限），
  不用主账号的 AccessKey。
- **阿里云自己不可用时放行**：校验接口超时、网络错误、5xx，按官方建议放行并记日志；接口正常返回「不通过」一律拦下；
  4xx（密钥、权限、欠费、参数）当成我们的错误报出来，不放行。
- **腾讯云的实现留着**，`HUMAN_CHECK_PROVIDER=tencent` 就能切回去。每家服务商在服务端、浏览器各一个文件
  （`packages/infra/src/human-check/`、`apps/web/src/lib/human-check/`）。
- **腾讯云验证码的免费套餐到期不续，不买套餐包。**

## 后果

- 按现在的量，一年几块到几十块钱，比腾讯云最小的套餐包便宜一个量级。量大了（一年 20 万次以上）再比较两家的包。
- 多一家云账号要管：阿里云账号欠费 7 天会释放配置，要留意余额。
- 阿里云那边出故障时，发短信只剩限频在挡。这是官方建议的取舍，故障期间短信可能被多刷一些。
- 阿里云校验参数比腾讯云的长，接口收凭证的单个字段上限从 4096 放到 8192 字符。
- 控制台建了一个 Web/H5 的滑块场景（策略「正式」）。场景刚建好的几分钟里还没生效，组件会交回降级凭证，服务端校验得到 F005 并拒绝，不会放行。
