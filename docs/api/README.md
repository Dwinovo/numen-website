# 0.1.9 联调与发布检查

接口以 [API v1 draft.2](numen-api-v1.openapi.json) 为准。示例使用保留域名。联调时使用同一环境的 `SITE_URL`、`SITE_URL/api/auth` 发行者和 `SITE_URL/api/v1` 受众。线上使用 HTTPS，本地可用回环地址。

## 迁移前

备份数据库，检查历史资源。以下查询应返回零行。统计包含下架和作者隐藏的内容，也包含待审首投。

```sql
SELECT r.kind, r.name, array_agg(r.id ORDER BY r.id) AS resources
FROM catalog.resource r
WHERE EXISTS (
  SELECT 1 FROM catalog.resource_version v
  WHERE v.resource_id = r.id AND v.payload->>'delivery' = 'package'
    AND v.status IN ('pending_review', 'published')
)
GROUP BY r.kind, r.name HAVING count(*) > 1;
```

如有冲突，停止切换，与作者核对归属、技能目录和 `SKILL.md` 的 `name`。迁移不会自动改名或覆盖文件。核对旧人设版本仍有对应的 `version_file`。先在副本上演练。

## 切换

1. 暂停投稿、审核、导入和旧 worker 写入。运行 `corepack pnpm --filter @numen/worker setup-db`，它执行迁移、登记公开客户端及环境受众、同步角色。更新所有网站和 worker 实例后再恢复写入。旧版本无法维护短名占用，也不认识新发布的单文件人设。
2. 社区文件桶为私有。若配置 `STORAGE_PUBLIC_BASE_URL`，必须使用 HTTPS、设置 `STORAGE_URL_SIGN_KEY`，验证 EdgeOne 对无签名和过期签名拒绝访问。未配置下载域名时由应用直接交付。模组本体继续使用单独的静态存储。
3. 刷新详情页、RSC、旧预览与下载路由的缓存。`/api/*` 和 `/oauth/*` 不允许边缘缓存。检查代理及日志不记录令牌、Cookie、授权码或完整授权查询串。已签发的短链接在到期前仍可能可用。
4. 在测试环境完成下面的验收后再开放。需回退时先停止写入，保留变更后的数据副本，核对旧程序与资源格式的兼容性，避免直接把旧写入端接回新库。

## 联调验收

- 普通账号提交三类资源。审核前不可见，审核后列表、详情对应同一版本。新版本发布后按旧版本 ID 下载仍得到原字节。并发提交同类同名资源只允许一位作者成功。
- 以游客检查详情 HTML、RSC、文件预览和新旧下载入口，确保拿不到原文。模组本体和插件链接保持公开。
- 从游戏发起浏览器授权，分别使用新注册、已有账号、拒绝和超时路径。不要把网页登录凭据交给游戏。验证登录后恢复原安装、退出与重启、刷新轮换、封禁和密码重置。
- 比较技能 ZIP、逐文件和人设 Markdown 的实际大小与 SHA-256。跨域跳转只向受信文件域发起无凭据的请求。验证同名冲突不覆盖、安装后重载、断网不影响本地库。
- 访问令牌有效期 15 分钟，刷新令牌闲置 30 天。退出撤销本次刷新授权。已经发出的访问令牌有剩余有效期，受保护接口还会检查账号状态。
