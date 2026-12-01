#!/usr/bin/env bash
# 恢复演练：从 COS 下载一份异地备份，恢复到一个临时的、不联网的 Postgres 容器，和线上逐表比行数，最后清理干净。
# 线上数据库只读（只数行数）。改了备份方式、升级 Postgres 大版本之后都要再跑一次。
#
#   ssh <服务器> 'bash -s -- "<备份的下载链接>"' < deploy/production/restore-drill.sh
#
# 服务器上的密钥对备份桶只能写，读不了，所以下载链接由人给：COS 控制台 → numen-backup 桶 → postgres/ 里挑一份
# →「复制临时链接」（或用主账号的凭证签一个短时链接）。不在仓库里的部署文件，不随发布传到服务器。
set -euo pipefail
url=${1:?用法：restore-drill.sh <备份的下载链接>}
name=$(basename "${url%%\?*}")
cd /opt/numen

work=$(mktemp -d /tmp/restore-drill.XXXXXX)
container=numen-restore-drill
cleanup() {
  docker rm -f "$container" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

started=$(date +%s)
curl -fsS -o "$work/backup.dump" "$url"
echo "下载 $name：$(du -h "$work/backup.dump" | cut -f1)"
if [ -f "backups/$name" ]; then
  cmp -s "$work/backup.dump" "backups/$name" && echo "和服务器本地那份一致" || echo "警告：和服务器本地那份不一致"
fi

# 和线上同一个镜像；不联网，密码随机，用完即删
docker run -d --name "$container" --network none -e POSTGRES_USER=numen -e POSTGRES_DB=numen \
  -e POSTGRES_PASSWORD="$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')" \
  -v "$work:/drill:ro" postgres:18-alpine >/dev/null
for _ in $(seq 60); do docker exec "$container" pg_isready -U numen -d numen -q && break; sleep 1; done
restore_started=$(date +%s)
docker exec "$container" pg_restore --exit-on-error -U numen -d numen /drill/backup.dump
echo "恢复用时 $(($(date +%s) - restore_started))s，从下载开始共 $(($(date +%s) - started))s"

count_tables="select format('select %L, count(*) from %I.%I', schemaname || '.' || tablename, schemaname, tablename)
  from pg_tables where schemaname not in ('pg_catalog', 'information_schema') order by 1 \gexec"
docker exec -i "$container" psql -U numen -d numen -At -F' ' <<<"$count_tables" | sort >"$work/restored.txt"
docker compose exec -T postgres psql -U numen -d numen -At -F' ' <<<"$count_tables" | sort >"$work/live.txt"

echo "表：恢复出 $(wc -l <"$work/restored.txt") 张，线上现在 $(wc -l <"$work/live.txt") 张"
echo "总行数：恢复出 $(awk '{s += $2} END {print s}' "$work/restored.txt")，线上现在 $(awk '{s += $2} END {print s}' "$work/live.txt")"
echo "行数不同的表（表名 恢复出来的 线上现在的；备份之后的正常写入和新迁移会出现在这里）："
join -a1 -a2 -e '缺' -o 0,1.2,2.2 "$work/restored.txt" "$work/live.txt" | awk '$2 != $3 { print "  " $0 }'
