# 0002 镜像构建的层缓存放在 CNB 制品库，依赖下载放进层里

- 状态：已接受，已落地
- 日期：2026-12-01（用户提出：不变的层应该直接用缓存）
- 另见：`Dockerfile`、`.cnb.yml`；CNB 文档「推送 buildx 构建缓存」（制品库 · Docker）

## 背景

`Dockerfile` 已经按变化频率分了层：基础镜像和 pnpm → 只看锁文件的依赖下载 → 源码和构建。但 CNB 每次构建都在一台新机器上，
本机没有层缓存。12-01 的构建日志里每一步都是重新执行（没有一步 CACHED）：锁文件没变也要重新下载全部依赖（约 35 秒），构建阶段约 107 秒。

依赖下载用的是 `--mount=type=cache`。这个目录只在同一台机器上留存，不会跟着层缓存走。

## 决定

- **层缓存放在 CNB 制品库**：`docker buildx build --cache-from/--cache-to type=registry,ref=…/numen-cache:<target>,mode=max`，
  web、worker 各一个缓存标签。这是 BuildKit 的标准做法，也是 CNB 文档给的写法；换构建平台只要换仓库地址。
- **依赖下载放进层里**：`pnpm fetch` 不再用 `--mount=type=cache`，下载的包直接留在 deps 层的 `/pnpm/store`，后面的离线安装和 `pnpm deploy` 从这里取。
  否则锁文件没变时 deps 层命中缓存、里面却是空的，离线安装会失败。

## 后果

- 锁文件没变时，基础镜像、pnpm、依赖下载三层直接取缓存，只重做源码之后的步骤。
- deps 层变大（里面是整个 pnpm store），只在锁文件变了时重新上传到缓存。
- Next.js 自己的构建缓存（`.next/cache`）这次没有带过去，web 构建每次从头编译（约 20 秒）。
- 第一次构建缓存是空的，第二次才看得到效果。
