#!/bin/sh
# Nightly backup: the database (gzipped SQL) and the storage volume (slips, product
# photos), kept for KEEP_DAYS days. Run from the project folder, e.g. in cron:
#   15 3 * * * cd /opt/super-ecommerce && sh deploy/backup.sh >> backups/backup.log 2>&1
set -eu

KEEP_DAYS="${KEEP_DAYS:-14}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$BACKUP_DIR"

# Same project and settings file as docker compose (override only for a test stack).
ENV_FILE="${ENV_FILE:-.env}"
PROJECT="${COMPOSE_PROJECT_NAME:-super-ecommerce}"
COMPOSE="docker compose -p $PROJECT --env-file $ENV_FILE"
# The root password from the settings file, read without exporting the whole file.
DB_ROOT_PASSWORD="$(grep '^DB_ROOT_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)"

# Dump to a file first: a failure inside a pipe would not stop the script, and an
# empty "backup" is only discovered on the day it is needed.
RAW="$BACKUP_DIR/.db-$STAMP.sql"
trap 'rm -f "$RAW"' EXIT
$COMPOSE exec -T -e MYSQL_PWD="$DB_ROOT_PASSWORD" db \
  mysqldump -u root --single-transaction --routines --triggers super_ecommerce > "$RAW"
if ! tail -n 1 "$RAW" | grep -q "Dump completed"; then
  echo "$(date '+%F %T') backup FAILED: database dump is incomplete" >&2
  exit 1
fi
gzip -c "$RAW" > "$BACKUP_DIR/db-$STAMP.sql.gz"

docker run --rm \
  -v "${PROJECT}_storage:/data:ro" \
  -v "$(cd "$BACKUP_DIR" && pwd)":/backup \
  alpine tar czf "/backup/storage-$STAMP.tgz" -C /data .

find "$BACKUP_DIR" -name 'db-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -name 'storage-*.tgz' -mtime +"$KEEP_DAYS" -delete

echo "$(date '+%F %T') backup ok: db-$STAMP.sql.gz storage-$STAMP.tgz"
