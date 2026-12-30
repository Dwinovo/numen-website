# numen-website

[言出法随 Numen](https://github.com/Dwinovo/minecraft-numen) 的社区分享站：浏览、安装、分享技能和人设，收录插件。

线上地址：<https://numenai.cn>（建设中）

设计文档见 [docs/设计-v0.2.md](docs/设计-v0.2.md)。

## 许可证

代码采用 [AGPL-3.0](LICENSE)，文档采用 CC BY 4.0。用户上传的资源由作者自选许可证。

## 0.1.9 社区分发

[API v1 draft.3](docs/api/numen-api-v1.openapi.json) · [短名](docs/adr/catalog/0003-installable-names.md) · [交付与预览](docs/adr/catalog/0004-community-distribution-v1.md) · [人设原件](docs/adr/catalog/0005-persona-original-file.md) · [游戏授权](docs/adr/identity/0009-game-oauth.md)

`setup-db` 会按当前 `SITE_URL` 登记游戏客户端和 API 受众。首次切换请先读[发布检查](docs/api/README.md)。

## 本地开发

需要 Node.js 24 以上（生产用 26）和 pnpm 10（`corepack pnpm`）。

```bash
corepack pnpm install
cp .env.example apps/web/.env.local     # 填上数据库、Redis 地址和密钥
cp apps/web/.env.local apps/worker/.env.local
corepack pnpm --filter @numen/worker setup-db   # 建表 + 同步权限和内置角色，可重复执行
corepack pnpm --filter @numen/web dev
```

短信和邮件默认是 console：验证码、找回密码链接打印在 web 的终端里。资源包默认存在 `STORAGE_LOCAL_DIR`（绝对路径，web 和 worker 要一致）。

上架官方技能和人设（需要本地有模组仓库）：`bash apps/worker/scripts/publish-official.sh <模组仓库>/plugins/minecraft/common/src/main/resources/numen`。

给自己设超级管理员：`corepack pnpm --filter @numen/worker grant-role <用户名> super_admin`。

改了某个模块的表（`src/db/schema.ts`）之后，在该模块目录下跑 `pnpm db:generate` 生成迁移文件，一起提交。

开发用的 PostgreSQL 18 和 Redis 8 见 [deploy/dev/compose.yaml](deploy/dev/compose.yaml)，可以本机用 Docker 跑，也可以跑在服务器上再用 SSH 隧道连。

提交前跑一遍 `corepack pnpm check`：格式与 lint、模块边界、类型检查、单元测试。

## 目录

```
apps/web          Next.js：页面 + 接口层（只做参数解析、鉴权、调用模块）
apps/worker       后台任务进程
packages/composition  组装入口：把模块和基础设施接起来，web 和 worker 共用
packages/db-kit   模块共用的数据库小工具（只依赖 drizzle 核心）
packages/kernel   共享基础：错误、ID、领域事件、权限声明、基础设施端口（接口）
packages/infra    端口的实现：PostgreSQL、Redis、腾讯云短信、迁移执行……
packages/modules  业务模块，每个只经由 src/index.ts 对外；表和迁移文件也在模块里
```

根目录的开发依赖里有 `kysely` 和 `@electric-sql/pglite`，代码不直接用：它们是 drizzle-orm 的可选对等依赖，Better Auth 和测试各自会带进来。放在根目录让所有包都解析到同一组，drizzle-orm 就只装一份，否则各包的数据库类型互相对不上。加了依赖后如果 `pnpm why drizzle-orm` 出现多个变体，跑一次 `pnpm dedupe`。
