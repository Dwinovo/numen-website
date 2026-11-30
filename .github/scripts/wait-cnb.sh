#!/usr/bin/env bash
# 等 CNB 上这个提交的镜像构建跑完，把每个阶段的结果打印出来；失败时带上失败阶段的日志末尾。
#   CNB_TOKEN=… wait-cnb.sh <提交号>
# 令牌只需要 repo-cnb-history、repo-commit-status 只读。
set -euo pipefail

sha=${1:?用法：wait-cnb.sh <提交号>}
repo=${CNB_REPO:-numenai/numen-website}
api="https://api.cnb.cool/$repo/-/build"
get() { curl -fsS -H "Authorization: Bearer ${CNB_TOKEN:?缺 CNB_TOKEN}" -H "Accept: application/json" "$api/$1"; }

# 推送后构建要过一会儿才出现
sn=""
for _ in $(seq 1 40); do
  sn=$(get "logs?page=1&pagesize=5&sha=$sha" | jq -r '[.data[] | select(.event == "push")][0].sn // empty')
  [ -n "$sn" ] && break
  sleep 5
done
[ -n "$sn" ] || { echo "CNB 上没有找到 $sha 的构建" >&2; exit 1; }
echo "CNB 构建：https://cnb.cool/$repo/-/build/logs/$sn"

status=""
for _ in $(seq 1 180); do
  status=$(get "logs?page=1&pagesize=5&sha=$sha" | jq -r --arg sn "$sn" '.data[] | select(.sn == $sn) | .status')
  case "$status" in pending | running | "") sleep 10 ;; *) break ;; esac
done

detail=$(get "status/$sn")
echo "$detail" | jq -r '.pipelinesStatus[] | .stages[] | "  \(.status)\t\(.name)\t\(.duration / 1000 | floor)s"'
if [ "$status" = success ]; then
  echo "CNB 构建成功"
  exit 0
fi

echo "CNB 结果：${status:-超时}" >&2
echo "$detail" | jq -r '.pipelinesStatus[] | .id as $p | .stages[] | select(.status != "success" and .status != "skipped") | "\($p) \(.id) \(.name)"' |
  while read -r pipeline stage name; do
    echo "── 阶段 $name 的日志（末尾）──" >&2
    get "logs/stage/$sn/$pipeline/$stage" | jq -r '.content[]?' | tail -n 60 >&2 || true
  done
exit 1
