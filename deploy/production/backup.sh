#!/bin/sh
# 每小时整点把数据库导出到 /backups，本地保留 KEEP_HOURS 小时。为什么是每小时 pg_dump，见 docs/adr/ops/0003。
# 异地副本由 worker 每小时传到 COS（见 apps/worker/src/backup-upload.ts），这里只管导出。
set -eu

backup() {
  file="/backups/numen-$(date +%Y%m%d-%H%M%S).dump"
  pg_dump --format=custom --file="$file.part"
  mv "$file.part" "$file"
  find /backups -name 'numen-*.dump' -mmin +"$(( ${KEEP_HOURS:-48} * 60 ))" -delete
  echo "[backup] $file $(du -h "$file" | cut -f1)"
}

# 距离下一个整点还有多少秒（去掉前导零，免得 08、09 被当成八进制）
seconds_until_next_hour() {
  m=$(date +%M | sed 's/^0//'); s=$(date +%S | sed 's/^0//')
  echo $(( 3600 - ${m:-0} * 60 - ${s:-0} ))
}

while true; do
  sleep "$(seconds_until_next_hour)"
  backup || echo "[backup] failed" >&2
done
