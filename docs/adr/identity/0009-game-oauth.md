# 0009 游戏用系统浏览器授权码与 PKCE 登录官网账号

- 状态：已接受，已落地
- 日期：2026-12-30
- 参见 [0008](0008-login-devices-from-better-auth.md)、[catalog 0004](../catalog/0004-community-distribution-v1.md)

## 背景

原生游戏能打开系统浏览器并接收本机回调。玩家应能使用已有官网会话，或在授权过程中注册。
游戏只需要读当前资料和下载社区资源。把网页会话、密码或长期通用令牌交给客户端会扩大权限。

## 决定

采用 [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html) 的公开原生客户端，预登记 `numen-minecraft`。
使用 [Better Auth OAuth Provider](https://better-auth.com/docs/plugins/oauth-provider) 的授权码、S256 PKCE、刷新和撤销能力。
仅允许 `http://127.0.0.1:<临时端口>/callback`。登录和注册都由官网完成，确认授权后返回同一次请求。
游戏权限限于 `profile:read`、`resources:download` 与保持登录的 `offline_access`。按环境限定 API 受众。
刷新令牌轮换，游戏退出撤销本次授权。凭据仅用于获准的操作，不可调用网站管理或投稿接口。

## 后果

网页仍使用现有 Cookie 会话，游戏 Bearer 只在明确支持的路由接受。账号封禁和密码重置要处理游戏授权。
不在 jar 内存储客户端密钥，不同时维护设备码或个人访问令牌流程。授权服务故障不能影响本地资源使用。
