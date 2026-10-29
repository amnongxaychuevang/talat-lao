#!/bin/sh
# Restore a backup made by backup.sh. This REPLACES the current data.
#   sh deploy/restore.sh backups/db-2026-10-29_0315.sql.gz [backups/storage-2026-10-29_0315.tgz]
set -eu

DB_FILE="${1:?usage: restore.sh <db-*.sql.gz> [storage-*.tgz]}"
STORAGE_FILE="${2:-}"

printf 'This replaces the shop database%s. Type YES to continue: ' "${STORAGE_FILE:+ and uploaded files}"
read -r answer
[ "$answer" = "YES" ] || { echo "Cancelled."; exit 1; }

# Same project and settings file as docker compose (override only for a test stack).
ENV_FILE="${ENV_FILE:-.env}"
PROJECT="${COMPOSE_PROJECT_NAME:-super-ecommerce}"
COMPOSE="docker compose -p $PROJECT --env-file $ENV_FILE"
DB_ROOT_PASSWORD="$(grep '^DB_ROOT_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)"

$COMPOSE stop backend
gunzip -c "$DB_FILE" | $COMPOSE exec -T -e MYSQL_PWD="$DB_ROOT_PASSWORD" db mysql -u root super_ecommerce

if [ -n "$STORAGE_FILE" ]; then
  docker run --rm \
    -v ${PROJECT}_storage:/data \
    -v "$(cd "$(dirname "$STORAGE_FILE")" && pwd)":/backup:ro \
    alpine sh -c "rm -rf /data/* && tar xzf /backup/$(basename "$STORAGE_FILE") -C /data && chown -R 1000:1000 /data"
fi

$COMPOSE start backend
echo "Restored."
