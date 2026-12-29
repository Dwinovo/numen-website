# 0001 模组 jar 由发版工作流直传静态资源桶、凭 GitHub OIDC 登记；下载页全部从发版记录得出

- 状态：已接受，已落地；更新日志可改、全球加速被 0002 修订；下载链接改经网站跳转计数，被 [admin 0002](../admin/0002-declared-daily-metrics.md) 修订；唯一键改成发布版本号、认两个工作流、加回实时构建，被 [0004](0004-live-builds.md) 修订
- 日期：2026-12-28（模组仓库提出「下载页接真实数据」；方案由用户确认，模组那边按约定接好了 `publish.yml` 的 `site` job）

## 背景

下载页（`/download`）一直用 `components/download/sample.ts` 里的样例数据：版本停在 0.1.6，链接指向要签名的 `files.numenai.cn`，点了都是 403；MC 版本和加载器是手写的列表，已经和模组对不上（少了 26.4、26.4.1，1.20.2、1.20.4 实际是 Forge）。

模组仓库的发版流程（`publish.yml`）是每条分支（一个 MC 版本）单独跑一次：构建一次，同一份产物推 maven、传 Modrinth 和 CurseForge、放进 GitHub Release。中途失败点「Re-run failed jobs」，复用同一份产物重跑失败的那几路。现在要让它同时把 jar 发到本站。

几个约束：

- GitHub 的机器在海外，往上海传文件很慢；服务器从 GitHub 下载更是一个字节都拉不下来（12-28 实测，api.github.com 和 OIDC 公钥能访问）。一次发版 16 个 MC 版本 × 2 个加载器，约 700MB。
- 网站服务器是 4C4G，前面有 EdgeOne，大请求体经过两层都不合适。
- 发版接口能往官方下载页放文件，权限大，不想在 GitHub 里放一个长期有效的密钥。

比较过：

- 像 Modrinth、CurseForge 那样一个 multipart 请求把 jar 直接 POST 给接口：最简单，但几十 MB 跨境经过 EdgeOne 和服务器。
- 让网站自己去 GitHub Release 拉：服务器连不上 GitHub。
- 先拿预签名地址直传对象存储，再登记：大文件上 S3/COS 的标准做法；文件不经过服务器，服务器从同地域的桶读回来核对。

鉴权比较过 API token（Modrinth、CurseForge 的做法）和 GitHub OIDC（PyPI、npm、crates.io 的 trusted publishing）。

## 决定

- 新模块 `releases`（`packages/modules/releases`）：一次发版 = 一个 MC 版本上一个版本号的一个渠道（alpha / beta / release），每个加载器一个 jar；记提交号、更新日志（Markdown 原文）、发布时间。加载器名照模组仓库 `build/release/` 下的目录名，模块不列举。
- 两步接口（`apps/web/src/app/api/mod-releases`）：
  1. `POST /api/mod-releases/uploads {mc, loaders}`：每个加载器一个 `uploadId` 和 1 小时有效的 PUT 地址（`incoming/<uploadId>`）。
  2. `POST /api/mod-releases {mc, version, channel, commit, changelog, files:[{loader, uploadId}]}`：网站从桶里读回文件，检查是 zip、不超过 128MB，自己算大小和 SHA-256，统一命名成 `numen-<加载器>-<MC>-<发布版本号>.jar`（发布版本号 = 版本号，预发布带渠道），写到 `mod/<MC>/<发布版本号>/` 下（永久缓存），一个事务写进这次发版的所有文件，删掉临时文件。201 新发布，200 和已有的完全相同（重跑），409 同一个版本已经有不一样的文件、提交或更新日志，或者已撤回。
- 鉴权用 GitHub OIDC：调用方带 GitHub 现签的令牌（受众是本站地址），网站核对签名、签发方、仓库的数字 ID 和工作流文件（`RELEASE_GITHUB_REPOSITORY_ID`、`RELEASE_GITHUB_WORKFLOW`），不认分支；另外要求令牌里的分支就是请求里的 MC 版本、提交就是这次运行的提交——哪条分支只能发它自己的 MC 版本。GitHub 里不存任何本站的密钥。核对在 `infra` 的 `GithubActionsVerifier`（kernel 端口 `CiVerifier`），接口外壳是 `server/http.ts` 的 `ciEndpoint`。
- jar 放站方的静态资源桶（site 0004 的那个），经 `static.numenai.cn` 公开下载、不签名。网站的子账号 `numen-web` 加上这个桶 `incoming/*`、`mod/*` 两个前缀的读写删权限；`incoming/` 有一天过期的生命周期规则。
- 下载页每次请求现查发版记录（CDN 缓存一分钟）：MC 版本、每个 MC 版本有哪些加载器、版本和渠道全从记录得出，不再有手写列表；更新日志在服务端渲染成 HTML。
- 运维命令 `releases`（`apps/worker/src/cli/releases.ts`）：`stage` 把本机的 jar 传进 `incoming/`（只连对象存储），`publish` 在服务器上登记（和接口同一个 `publish`），`withdraw` 撤回（下载页不再列出、删文件、按网址刷新 CDN，同一个版本不能再发）。接入之前发的 0.1.8-beta 就是这样补登的：本机从 GitHub 下载、`stage`，服务器 `publish`，提交号取各 MC 版本的 tag `v0.1.8-<MC>-beta`。
- 发版和撤回进操作日志（`releases.published`、`releases.withdrawn`），发版记下 CI 运行的网址。

## 后果

- 重跑安全的前提是复用同一份构建产物：重新构建出的 jar 字节不同，会被当成「同版本换了内容」拒掉。模组那边的 `site` job 只用 build 的 artifact。
- 16 个 MC 版本同时发版互不影响：唯一约束只在「MC 版本 + 版本号 + 渠道」上，各自的临时文件也不相干。
- 补登的版本只有 GitHub Release 的一份说明，16 个 MC 版本共用；以后走接口的版本各用各分支生成的更新日志。
- 原来设计稿里「实时构建」（每次提交的包）和 Modrinth 链接先去掉：模组那边还没有对应的流程，Modrinth 项目页对外还是 404。实时构建的设计在 git 历史里（`components/download/DownloadCenter.tsx`），有了流程再加回来。
- 更新日志按 Markdown 原样显示，原来按「新功能 / 改进 / 修复 / 不兼容」打标签的设计去掉了：发版流程生成的就是 Markdown，再解析一遍是把模组那边的格式写死在网站里。
- 本地开发的静态存储是本机目录，没有直传地址，接口会返回 503；下载由 `/api/mod-releases/files/...` 转发。
- 全球加速先不开（用户 12-28 定）：每个构建任务只传两个约 22MB 的 jar，跨境直传也来得及。联调时看 CI 日志里的上传耗时，慢了或失败再开桶的全球加速、把 `STATIC_UPLOAD_ACCELERATE` 改成 true，不用改代码；按上传流量计费，一次全量发版约 0.7GB，不到 1 元。
- EdgeOne 只管下载：它回源私有桶时用自己的身份签名，和发给 CI 的预签名上传地址冲突，上传不走它。
