#!/bin/sh
# 每天凌晨 4 点（容器时区）把数据库导出到 /backups，保留 KEEP_DAYS 天。
# 异地副本由 worker 每小时传到 COS（见 apps/worker/src/backup-upload.ts），这里只管导出。
set -eu

backup() {
  file="/backups/numen-$(date +%Y%m%d-%H%M%S).dump"
  pg_dump --format=custom --file="$file.part"
  mv "$file.part" "$file"
  find /backups -name 'numen-*.dump' -mtime +"${KEEP_DAYS:-14}" -delete
  echo "[backup] $file $(du -h "$file" | cut -f1)"
}

# 距离下一个凌晨 4 点还有多少秒（去掉前导零，免得 08、09 被当成八进制）
seconds_until_four() {
  h=$(date +%H | sed 's/^0//'); m=$(date +%M | sed 's/^0//'); s=$(date +%S | sed 's/^0//')
  left=$(( (4 * 3600 - (${h:-0} * 3600 + ${m:-0} * 60 + ${s:-0}) + 86400) % 86400 ))
  [ "$left" -gt 0 ] || left=86400
  echo "$left"
}

while true; do
  sleep "$(seconds_until_four)"
  backup || echo "[backup] failed" >&2
done
