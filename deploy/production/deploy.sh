#!/usr/bin/env bash
# 在服务器上发布一个版本：deploy.sh <版本号（git 提交号）> [源码包.tar.gz]
#
# 镜像在服务器上构建：从境外（GitHub）往国内镜像仓库推镜像会卡住，而服务器推拉镜像仓库走腾讯内网。
#   1. 镜像仓库里已有这个版本（回退、重跑）→ 直接用；没有 → 用源码包构建 web、worker 并推上去
#   2. 跑数据库迁移；失败就停下，线上还是旧版本
#   3. 用新版本重启
set -euo pipefail

tag=${1:?用法：deploy.sh <版本号> [源码包.tar.gz]}
src=${2:-}
cd "$(dirname "$0")"

registry=$(sed -n 's/^IMAGE_REGISTRY=//p' .env)
[ -n "$registry" ] || { echo ".env 里缺 IMAGE_REGISTRY" >&2; exit 1; }
images=(web worker)

exists() { docker buildx imagetools inspect "$1" >/dev/null 2>&1; }

missing=()
for name in "${images[@]}"; do
  exists "$registry/numen-$name:$tag" || missing+=("$name")
done

if [ ${#missing[@]} -gt 0 ]; then
  [ -n "$src" ] || { echo "镜像仓库里没有 $tag（${missing[*]}），需要源码包" >&2; exit 1; }
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  tar -xzf "$src" -C "$work"
  for name in "${missing[@]}"; do
    docker buildx build --target "$name" --tag "$registry/numen-$name:$tag" --push "$work"
  done
fi

previous=$(sed -n 's/^IMAGE_TAG=//p' .env)
sed -i "s|^IMAGE_TAG=.*|IMAGE_TAG=$tag|" .env

docker compose pull web worker migrate
if ! docker compose run --rm migrate; then
  sed -i "s|^IMAGE_TAG=.*|IMAGE_TAG=$previous|" .env
  echo "迁移失败，线上保持 $previous" >&2
  exit 1
fi
docker compose up -d --remove-orphans

# 只清掉没人用的镜像和过大的构建缓存；镜像仓库里保留最近 20 个版本，回退从那里拉
docker image prune -f
docker builder prune -f --max-used-space 5gb
echo "已发布 $tag"
