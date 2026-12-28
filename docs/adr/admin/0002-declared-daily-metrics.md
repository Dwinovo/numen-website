# 0002 指标由各模块声明，按天累计在 analytics 的一张表里

- 状态：已接受，已落地
- 日期：2026-12-28

## 背景

数据看板要显示访问、注册、下载、审核、社区这几类数。设计稿原来的写法是「页面发统计请求，先进 Redis，每小时汇总进 PostgreSQL」，analytics 模块一直是空的。动手前要定的是：

- 数从哪来。一部分是已经有的领域事件（注册、登录、提交版本、审核结论、评论、举报……），一部分没有事件（页面浏览、资源下载、模组下载）。
- 谁认识具体指标。如果 analytics 里写「注册数 = 数 identity.user_registered」，加一个指标就要改 analytics，违背「不为单个类型写特例」。
- 「现在有多少待审核」这类当前数要不要也进统计表。
- 模组 jar 在 `static.numenai.cn`，下载直接走 EdgeOne，网站看不到。EdgeOne 的日志要另开、按量收费、延迟高，而且是第二个数据来源。

## 决定

- **指标由拥有它的模块声明**（kernel 的 `defineMetrics`，在各模块的 `metrics.ts`）：名字、中文名、说明；来自事件的再写是哪个事件、要不要算（`when`）、按什么维度拆开（`dimensions`）、按什么当天去重（`unique`）。站点自己的访问指标声明在 composition（`siteMetrics`）。组装入口把所有声明合成一份交给 analytics；analytics 不认识任何具体指标，加指标只改声明它的模块。
- **两种来源，一张表**：
  - 来自事件的：analytics 订阅全部事件（`bus.subscribeAll`），按声明累计，按事件 ID 去重（`counted_event`，留 14 天，比发件箱重投的时间长），重投不会多算。加了指标或改了算法，用 `worker analytics rebuild` 从操作日志整体重放。
  - 没有事件的（浏览、下载）：模块调 kernel 的 `UsageCounter` 端口直接计数，analytics 实现它，只认声明过、并且不是来自事件的指标。
  - 都写进 `analytics.metric_daily`（指标、日期、维度 jsonb、数），日期按北京时间切分。当天去重（访客、登录人数）用 `metric_unique` 记摘要，worker 每小时清掉两天前的。
  - 不经过 Redis：每次计数就是一条 upsert，量级远够用；少一层就少一个数据丢失和对不上的地方。
- **当前数不进统计表**：待审核、待处理的举报、用户总数、各类资源数、发版概况由各模块自己的统计方法给（`review.stats`、`reports.stats`、`accounts.stats`、`catalog.stats`、`releases.overview`），各自按自己的权限检查。统计表只放按天累计的数。
- **页面浏览**：公开页面被 CDN 缓存，页面里用 `sendBeacon` 发一个统计请求（`/api/analytics/pageview`），只记栏目、来源域名、设备类型 / 系统 / 浏览器，访客按 IP 等算出的摘要当天去重，不记 IP 和完整网址（隐私政策已同步）。
- **模组下载经网站跳转计数**：下载页的链接改成 `/api/mod-releases/files/<位置>`，网站计一次（按 MC 版本、加载器、渠道拆开，同一访客同一文件当天只算一次）再 302 到 `static.numenai.cn`。文件本身仍由 CDN 发，网站只多一次很轻的跳转。
- 给已有版本补加载器另发 `releases.loaders_added`，`releases.published` 只表示新版本，「模组发版」指标才不会重复算。
- 看板放哪些指标、怎么分区写在 `apps/web/src/server/dashboard.ts` 的几张表里，页面按表画；没有看板权限（`analytics.view`）的人进 `/admin` 直接去他能看的第一个栏目。

## 后果

- 加一个按天的指标：在拥有它的模块声明一行（来自事件的不用写别的代码），想上看板再在 `dashboard.ts` 加一行；已有的历史事件跑一次 `rebuild` 就补上。
- 用量计数没有事件可重放，`rebuild` 不动它们；上线前的浏览和下载没有记录，看板从上线那天开始有数。
- 维度名没有在声明里列出，看板配置里写错维度名只会显示「还没有数据」，不会报错。
- EdgeOne 控制台仍然是带宽、缓存命中率的来源，那些不是业务数，不进看板。
