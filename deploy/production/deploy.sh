#!/usr/bin/env bash
# 发布一个版本。镜像由 CNB 构建好、推到 CNB 制品库，这里只拉取和切换，服务器不构建。
#
#   ssh <服务器> deploy <提交号> < 部署文件.tar   GitHub 发布流程调用：先装上这个版本的部署文件，再发布
#   /opt/numen/deploy.sh <提交号>                  手动回退：用现有的部署文件发布某个已构建的版本
#
# 发布用的那把 SSH 密钥在 authorized_keys 里配了 command="/opt/numen/deploy.sh"，只能执行这个脚本。
# 步骤：拉镜像 → 跑迁移（失败就停，线上不动）→ 重启并等健康检查（不过就回到上一个版本）→ 刷新 CDN 缓存。
# 迁移只往前走，回退到旧版本时数据库还是新结构，所以表结构变更要先加后删、分两次发布。
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

if [ -n "${SSH_ORIGINAL_COMMAND:-}" ]; then
  read -r verb tag extra <<<"$SSH_ORIGINAL_COMMAND"
  if [ "$verb" != deploy ] || [ -n "${extra:-}" ]; then
    echo "只允许：deploy <提交号>" >&2
    exit 2
  fi
  with_bundle=1
else
  tag=${1:-}
  with_bundle=0
fi
if ! [[ "$tag" =~ ^[0-9a-f]{40}$ ]]; then
  echo "版本号要是完整的 git 提交号" >&2
  exit 2
fi

if [ "$with_bundle" = 1 ]; then
  # 部署文件随版本走：从标准输入收 tar，只取认识的几个文件，换上之后用新的 deploy.sh 接着发布
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  tar -x -C "$work" -f -
  for f in compose.yaml Caddyfile backup.sh deploy.sh; do
    [ -f "$work/$f" ] || { echo "部署文件里缺 $f" >&2; exit 1; }
  done
  install -m 644 "$work/compose.yaml" "$work/Caddyfile" .
  install -m 755 "$work/backup.sh" "$work/deploy.sh" .
  exec env -u SSH_ORIGINAL_COMMAND ./deploy.sh "$tag"
fi

# 同一时间只发布一个版本
exec 9>.deploy.lock
flock 9

# 挂进容器的配置文件的校验和，compose.yaml 把它写进对应服务的标签：文件内容变了，那个服务才会重建
CADDYFILE_SHA256=$(sha256sum Caddyfile | cut -d' ' -f1)
BACKUP_SH_SHA256=$(sha256sum backup.sh | cut -d' ' -f1)
export CADDYFILE_SHA256 BACKUP_SH_SHA256

previous=$(sed -n 's/^IMAGE_TAG=//p' .env)
set_tag() { sed -i "s|^IMAGE_TAG=.*|IMAGE_TAG=$1|" .env; }
fail() {
  echo "$1" >&2
  exit 1
}

set_tag "$tag"
docker compose pull --quiet web worker migrate || { set_tag "$previous"; fail "拉不到 $tag 的镜像，线上保持 $previous"; }
docker compose run --rm migrate || { set_tag "$previous"; fail "迁移失败，线上保持 $previous"; }

if ! docker compose up -d --remove-orphans --wait --wait-timeout 120; then
  echo "新版本没通过健康检查，回到 $previous" >&2
  set_tag "$previous"
  if [ "$previous" != none ]; then docker compose up -d --remove-orphans --wait --wait-timeout 120 || true; fi
  exit 1
fi

# 刷新失败不算发布失败：网站已经是新版本，只是 CDN 可能还缓存着旧页面
docker compose run --rm --no-deps migrate node_modules/.bin/tsx src/cli/purge-cdn.ts ||
  echo "警告：CDN 缓存没刷新成功，请到 EdgeOne 控制台手动刷新" >&2

# 本地只留近期的镜像；更早的版本要回退时从 CNB 制品库重新拉
docker image prune -af --filter "until=168h" >/dev/null
echo "已发布 $tag"
