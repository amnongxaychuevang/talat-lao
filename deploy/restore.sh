#!/bin/sh
# Restore a backup made by backup.sh. This REPLACES the current data.
#   sh deploy/restore.sh backups/db-2026-11-29_0315.sql.gz.enc [backups/storage-2026-11-29_0315.tgz.enc]
# Encrypted files (.enc) need BACKUP_PASSPHRASE (environment or .env). Same DB_MODE settings as backup.sh.
set -eu

DB_FILE="${1:?usage: restore.sh <db-*.sql.gz[.enc]> [storage-*.tgz[.enc]]}"
STORAGE_FILE="${2:-}"

ENV_FILE="${ENV_FILE:-.env}"
conf() {
  eval "v=\${$1:-}"
  if [ -z "$v" ] && [ -f "$ENV_FILE" ]; then v="$(grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true)"; fi
  printf '%s' "${v:-$2}"
}
DB_MODE="$(conf DB_MODE container)"
DB_CONTAINER="$(conf DB_CONTAINER rental-uat-db)"
BACKEND_CONTAINER="$(conf BACKEND_CONTAINER talatlao-api)"
PROJECT="$(conf COMPOSE_PROJECT_NAME talatlao)"
PASSPHRASE="$(conf BACKUP_PASSPHRASE '')"

printf 'This replaces the shop database%s. Type YES to continue: ' "${STORAGE_FILE:+ and uploaded files}"
read -r answer
[ "$answer" = "YES" ] || { echo "Cancelled."; exit 1; }

# A readable copy of an encrypted file (removed at the end).
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
plain() {
  case "$1" in
    *.enc)
      [ -n "$PASSPHRASE" ] || { echo "BACKUP_PASSPHRASE is needed for $1" >&2; exit 1; }
      out="$WORK/$(basename "$1" .enc)"
      BACKUP_PASSPHRASE="$PASSPHRASE" openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$1" -out "$out" -pass env:BACKUP_PASSPHRASE
      printf '%s' "$out" ;;
    *) printf '%s' "$1" ;;
  esac
}
DB_PLAIN="$(plain "$DB_FILE")"

if [ "$DB_MODE" = "compose" ]; then
  COMPOSE="docker compose -p $PROJECT --env-file $ENV_FILE"
  DB_ROOT_PASSWORD="$(conf DB_ROOT_PASSWORD '')"
  DB_NAME="$(conf DB_NAME talatlao)"
  $COMPOSE stop backend
  gunzip -c "$DB_PLAIN" | $COMPOSE exec -T -e MYSQL_PWD="$DB_ROOT_PASSWORD" db mysql -u root "$DB_NAME"
else
  url_part() { docker exec "$BACKEND_CONTAINER" node -e "const u=new URL(process.env.DATABASE_URL);process.stdout.write(decodeURIComponent($1))"; }
  DB_USER="$(url_part u.username)"
  DB_PASS="$(url_part u.password)"
  DB_NAME="$(url_part 'u.pathname.slice(1)')"
  docker stop "$BACKEND_CONTAINER"
  gunzip -c "$DB_PLAIN" | docker exec -i -e MYSQL_PWD="$DB_PASS" "$DB_CONTAINER" mysql -u "$DB_USER" "$DB_NAME"
fi

if [ -n "$STORAGE_FILE" ]; then
  STORAGE_PLAIN="$(plain "$STORAGE_FILE")"
  docker run --rm \
    -v "${PROJECT}_storage:/data" \
    -v "$(cd "$(dirname "$STORAGE_PLAIN")" && pwd)":/backup:ro \
    alpine sh -c "rm -rf /data/* && tar xzf /backup/$(basename "$STORAGE_PLAIN") -C /data && chown -R 1000:1000 /data"
fi

if [ "$DB_MODE" = "compose" ]; then
  docker compose -p "$PROJECT" --env-file "$ENV_FILE" start backend
else
  docker start "$BACKEND_CONTAINER"
fi
echo "Restored."
