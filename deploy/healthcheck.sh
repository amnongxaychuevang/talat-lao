#!/bin/sh
# Watchdog for the API, every 5 minutes in cron:
#   */5 * * * * cd /root/talatlao && sh deploy/healthcheck.sh >> backups/health.log 2>&1
# - /api/health fails 3 times in a row → restarts the API container (Docker only restarts a container
#   that exits, not one that hangs) and says so.
# - status "degraded" (a background job keeps failing, disk nearly full) → says so, at most once an hour.
# - no backup for more than a day → says so, at most once an hour.
# "Says so" = a line in the log, and a Telegram message when TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set
# (free: create a bot with @BotFather, send it a message, read the chat id from getUpdates).
# An outside monitor (e.g. UptimeRobot, free) should still watch the public URL: this script cannot
# report the whole server being down.
set -u

ENV_FILE="${ENV_FILE:-.env}"
conf() {
  eval "v=\${$1:-}"
  if [ -z "$v" ] && [ -f "$ENV_FILE" ]; then v="$(grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true)"; fi
  printf '%s' "${v:-$2}"
}
URL="$(conf HEALTH_URL http://127.0.0.1:6001/api/health)"
CONTAINER="$(conf BACKEND_CONTAINER talatlao-api)"
BOT="$(conf TELEGRAM_BOT_TOKEN '')"
CHAT="$(conf TELEGRAM_CHAT_ID '')"
STATE_DIR="${BACKUP_DIR:-./backups}/.health"
mkdir -p "$STATE_DIR"
log() { echo "$(date '+%F %T') $*"; }

notify() {
  log "$1"
  if [ -n "$BOT" ] && [ -n "$CHAT" ]; then
    curl -fsS --max-time 10 "https://api.telegram.org/bot$BOT/sendMessage" \
      --data-urlencode "chat_id=$CHAT" --data-urlencode "text=TalatLao: $1" >/dev/null 2>&1 || log "telegram message failed"
  fi
}
# Once an hour per kind of warning, so a lasting problem does not send a message every 5 minutes.
once_an_hour() {
  f="$STATE_DIR/$1"
  if [ -f "$f" ] && [ -z "$(find "$f" -mmin +60 2>/dev/null)" ]; then return 1; fi
  touch "$f"
}

BODY="$(curl -fsS --max-time 10 "$URL" 2>/dev/null)"
if [ $? -ne 0 ] || [ -z "$BODY" ]; then
  FAILS=$(( $(cat "$STATE_DIR/fails" 2>/dev/null || echo 0) + 1 ))
  echo "$FAILS" > "$STATE_DIR/fails"
  log "health check failed ($FAILS in a row)"
  if [ "$FAILS" -ge 3 ]; then
    docker restart "$CONTAINER" >/dev/null 2>&1 && notify "API did not answer 3 times: restarted $CONTAINER" || notify "API is down and could not be restarted"
    echo 0 > "$STATE_DIR/fails"
  fi
  exit 0
fi

if [ "$(cat "$STATE_DIR/fails" 2>/dev/null || echo 0)" -ge 1 ]; then log "health ok again"; fi
echo 0 > "$STATE_DIR/fails"

case "$BODY" in
  *'"status":"degraded"'*) once_an_hour degraded && notify "API is up but degraded: $BODY" ;;
esac

LAST_OK="${BACKUP_DIR:-./backups}/last-ok"
if [ ! -f "$LAST_OK" ] || [ -n "$(find "$LAST_OK" -mmin +1560 2>/dev/null)" ]; then
  once_an_hour backup && notify "no successful backup for more than a day (see backups/backup.log)"
fi
exit 0
