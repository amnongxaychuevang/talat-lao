#!/bin/sh
# Proves the newest backup can really be restored, without touching the live data: loads it into a
# throw-away MySQL container, counts the main tables, checks the storage archive, then removes it all.
# Monthly in cron (a MySQL container needs ~400 MB RAM for a minute: run it at night):
#   30 4 1 * * cd /root/talatlao && sh deploy/verify-backup.sh >> backups/verify.log 2>&1
set -eu

ENV_FILE="${ENV_FILE:-.env}"
conf() {
  eval "v=\${$1:-}"
  if [ -z "$v" ] && [ -f "$ENV_FILE" ]; then v="$(grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true)"; fi
  printf '%s' "${v:-$2}"
}
PASSPHRASE="$(conf BACKUP_PASSPHRASE '')"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
NAME="talatlao-verify-$$"
log() { echo "$(date '+%F %T') $*"; }

DB_FILE="$(ls -t "$BACKUP_DIR"/db-*.sql.gz* 2>/dev/null | head -n 1 || true)"
STORAGE_FILE="$(ls -t "$BACKUP_DIR"/storage-*.tgz* 2>/dev/null | head -n 1 || true)"
[ -n "$DB_FILE" ] || { log "verify FAILED: no backup found in $BACKUP_DIR" >&2; exit 1; }

WORK="$(mktemp -d)"
cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
plain() {
  case "$1" in
    *.enc)
      out="$WORK/$(basename "$1" .enc)"
      BACKUP_PASSPHRASE="$PASSPHRASE" openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$1" -out "$out" -pass env:BACKUP_PASSPHRASE
      printf '%s' "$out" ;;
    *) printf '%s' "$1" ;;
  esac
}

DB_PLAIN="$(plain "$DB_FILE")"
gzip -t "$DB_PLAIN"
if [ -n "$STORAGE_FILE" ]; then
  FILES="$(tar tzf "$(plain "$STORAGE_FILE")" | wc -l)"
  log "storage archive ok: $FILES entries in $(basename "$STORAGE_FILE")"
fi

docker run -d --name "$NAME" -e MYSQL_ROOT_PASSWORD=verify -e MYSQL_DATABASE=verify mysql:8.4 >/dev/null
for _ in $(seq 1 60); do
  docker exec "$NAME" mysql -uroot -pverify -e 'SELECT 1' verify >/dev/null 2>&1 && break
  sleep 2
done
gunzip -c "$DB_PLAIN" | docker exec -i "$NAME" mysql -uroot -pverify verify 2>/dev/null

count() { docker exec "$NAME" mysql -uroot -pverify -N -e "SELECT COUNT(*) FROM $1" verify 2>/dev/null; }
TABLES="$(docker exec "$NAME" mysql -uroot -pverify -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='verify'" 2>/dev/null)"
[ "${TABLES:-0}" -gt 20 ] || { log "verify FAILED: only ${TABLES:-0} tables restored from $(basename "$DB_FILE")" >&2; exit 1; }
log "verify ok: $(basename "$DB_FILE") -> $TABLES tables; users=$(count users) shops=$(count shops) products=$(count products) orders=$(count orders)"
