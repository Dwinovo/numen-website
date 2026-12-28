# 架构决策记录（ADR）

每条记录写一个决定：当时的背景、定了什么、带来什么后果。格式照 Michael Nygard 的
[Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)（2011），和 Numen 模组仓库的 `docs/adr/` 同一套写法。

- 按领域分目录，每个目录各自编号，编号不复用。跨目录引用写目录名加编号，如「identity 0001」。
- 记录定下以后不改内容；决定变了就写一条新的，旧的状态改成「被 NNNN 取代」或「被 NNNN 修订」，两条互相链接。
- 状态：已接受、被取代、被修订；定了还没做的写「已接受，未落地」。
- 现状与细节看设计稿（`docs/设计-v0.2.md`）；ADR 只记为什么这样定。

按关心的问题分，不按模块分：一个决定常横跨几个模块，模块还会改名、拆分。想按模块查，看最后一列。

| 领域 | 目录 | 一句话 | 主要涉及的模块 |
|---|---|---|---|
| 账号与防刷 | [identity/](identity/README.md) | 注册登录、手机号、发短信前怎么挡机器 | `identity`、`infra`（人机验证、短信）、`apps/web` |
| 资源 | [catalog/](catalog/README.md) | 技能、人设、插件怎么组织、怎么找 | `catalog`（含浏览器也用的 `rules` 入口）、`publishing`、`apps/web`（列表页、发布表单） |
| 站点内容 | [site/](site/README.md) | 文档等站方自己的内容放在哪、怎么渲染；站点页面的框架 | `apps/web`（`content/docs`、`lib/docs`、`components/markdown`、`components/account`、`components/ui`） |
| 模组发版 | [releases/](releases/README.md) | 模组 jar 怎么从发版流程到下载页：存在哪、谁能发、怎么撤回 | `releases`、`infra`（OIDC、COS 直传）、`apps/web`（`/api/mod-releases`、下载页）、`apps/worker`（`releases` 命令） |
| 管理后台与统计 | [admin/](admin/README.md) | 后台放在哪、长什么样，看板的数从哪来、怎么算 | `analytics`、各模块的 `metrics.ts` 和统计方法、`composition`（指标汇总）、`apps/web`（`app/(admin)`、`server/dashboard.ts`、`components/admin`） |
| 运维与发布 | [ops/](ops/README.md) | 服务器怎么盯、出了问题谁知道，镜像怎么构建、怎么发布 | `.cnb.yml`、`Dockerfile`、`deploy/production`、腾讯云控制台 |

12-01 之前的决定写在设计稿各节里（标着日期），没有补成 ADR；以后改到哪条，再按这里的写法补一条新的。
