#!/bin/sh
# Nightly backup: the database (gzipped SQL) and the storage volume (product photos, payment slips,
# shop ID documents), kept KEEP_DAYS days on the server and, when RCLONE_REMOTE is set, copied off
# the server (Google Drive, S3, Backblaze… anything rclone knows), encrypted.
#
# Run from the project folder, e.g. in cron (03:15 every night):
#   15 3 * * * cd /root/talatlao && sh deploy/backup.sh >> backups/backup.log 2>&1
#
# Settings come from the environment or from the .env file (ENV_FILE):
#   DB_MODE          container  = an existing MySQL container shared with other apps (trial VPS: rental-uat-db)
#                    compose    = the db service of docker-compose.yml (own server)            [default: container]
#   DB_CONTAINER     the MySQL container in container mode                                    [rental-uat-db]
#   BACKEND_CONTAINER the API container (its DATABASE_URL gives user, password, database)     [talatlao-api]
#   COMPOSE_PROJECT_NAME  compose project; the storage volume is <project>_storage            [talatlao]
#   KEEP_DAYS        days kept on the server                                                  [14]
#   BACKUP_PASSPHRASE  encrypts every file (openssl AES-256). Required for RCLONE_REMOTE.
#   RCLONE_REMOTE    e.g. gdrive:talatlao-backups (set up once with `rclone config`)
#   OFFSITE_KEEP_DAYS  days kept off the server                                               [30]
set -eu

ENV_FILE="${ENV_FILE:-.env}"
# A setting: the environment first, then the .env file, then the default.
conf() {
  eval "v=\${$1:-}"
  if [ -z "$v" ] && [ -f "$ENV_FILE" ]; then v="$(grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true)"; fi
  printf '%s' "${v:-$2}"
}

DB_MODE="$(conf DB_MODE container)"
DB_CONTAINER="$(conf DB_CONTAINER rental-uat-db)"
BACKEND_CONTAINER="$(conf BACKEND_CONTAINER talatlao-api)"
PROJECT="$(conf COMPOSE_PROJECT_NAME talatlao)"
KEEP_DAYS="$(conf KEEP_DAYS 14)"
PASSPHRASE="$(conf BACKUP_PASSPHRASE '')"
REMOTE="$(conf RCLONE_REMOTE '')"
OFFSITE_KEEP_DAYS="$(conf OFFSITE_KEEP_DAYS 30)"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$BACKUP_DIR"
log() { echo "$(date '+%F %T') $*"; }

# Shop ID cards and bank slips never leave this server unencrypted.
if [ -n "$REMOTE" ] && [ -z "$PASSPHRASE" ]; then
  log "backup FAILED: RCLONE_REMOTE is set but BACKUP_PASSPHRASE is empty (refusing to upload unencrypted)" >&2
  exit 1
fi

# Dump to a file first: a failure inside a pipe would not stop the script, and an empty
# "backup" is only discovered on the day it is needed.
RAW="$BACKUP_DIR/.db-$STAMP.sql"
trap 'rm -f "$RAW"' EXIT
if [ "$DB_MODE" = "compose" ]; then
  DB_ROOT_PASSWORD="$(conf DB_ROOT_PASSWORD '')"
  DB_NAME="$(conf DB_NAME talatlao)"
  docker compose -p "$PROJECT" --env-file "$ENV_FILE" exec -T -e MYSQL_PWD="$DB_ROOT_PASSWORD" db \
    mysqldump -u root --single-transaction --no-tablespaces --routines --triggers "$DB_NAME" > "$RAW"
else
  # The API's own connection details (decoded by node in the API container: no guessing at URL escapes).
  url_part() { docker exec "$BACKEND_CONTAINER" node -e "const u=new URL(process.env.DATABASE_URL);process.stdout.write(decodeURIComponent($1))"; }
  DB_USER="$(url_part u.username)"
  DB_PASS="$(url_part u.password)"
  DB_NAME="$(url_part 'u.pathname.slice(1)')"
  docker exec -i -e MYSQL_PWD="$DB_PASS" "$DB_CONTAINER" \
    mysqldump -u "$DB_USER" --single-transaction --no-tablespaces --routines --triggers "$DB_NAME" > "$RAW"
fi
if ! tail -n 1 "$RAW" | grep -q "Dump completed"; then
  log "backup FAILED: database dump is incomplete" >&2
  exit 1
fi
DB_FILE="db-$STAMP.sql.gz"
gzip -c "$RAW" > "$BACKUP_DIR/$DB_FILE"

STORAGE_FILE="storage-$STAMP.tgz"
docker run --rm \
  -v "${PROJECT}_storage:/data:ro" \
  -v "$(cd "$BACKUP_DIR" && pwd)":/backup \
  alpine tar czf "/backup/$STORAGE_FILE" -C /data .

# Encrypt (the plain copies are removed): restore.sh and verify-backup.sh decrypt with the same passphrase.
if [ -n "$PASSPHRASE" ]; then
  for f in "$DB_FILE" "$STORAGE_FILE"; do
    BACKUP_PASSPHRASE="$PASSPHRASE" openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
      -in "$BACKUP_DIR/$f" -out "$BACKUP_DIR/$f.enc" -pass env:BACKUP_PASSPHRASE
    rm -f "$BACKUP_DIR/$f"
  done
  DB_FILE="$DB_FILE.enc"
  STORAGE_FILE="$STORAGE_FILE.enc"
fi

find "$BACKUP_DIR" -maxdepth 1 \( -name 'db-*.sql.gz*' -o -name 'storage-*.tgz*' \) -mtime +"$KEEP_DAYS" -delete

# Off the server: if the server is lost, its own backups are lost with it.
if [ -n "$REMOTE" ]; then
  rclone copy "$BACKUP_DIR/$DB_FILE" "$REMOTE"
  rclone copy "$BACKUP_DIR/$STORAGE_FILE" "$REMOTE"
  rclone delete --min-age "${OFFSITE_KEEP_DAYS}d" "$REMOTE"
  log "copied off the server to $REMOTE"
fi

date '+%F %T' > "$BACKUP_DIR/last-ok"
log "backup ok: $DB_FILE $STORAGE_FILE"
