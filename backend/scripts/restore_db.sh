#!/bin/bash
# Restore MySQL Database Script

# Load environment variables from .env
if [ -f .env ]; then
  export $(cat .env | xargs)
fi

DB_USER=${DB_USERNAME:-root}
DB_PASS=${DB_PASSWORD:-}
DB_NAME=${DB_DATABASE:-super_ecommerce}
DB_HOST=${DB_HOST:-localhost}

if [ -z "$1" ]; then
  echo "Usage: ./restore_db.sh <path_to_backup_file.sql>"
  exit 1
fi

BACKUP_FILE=$1

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Error: File $BACKUP_FILE not found!"
  exit 1
fi

echo "Starting restoration of database: $DB_NAME from $BACKUP_FILE..."

if [ -z "$DB_PASS" ]; then
  mysql -h "$DB_HOST" -u "$DB_USER" "$DB_NAME" < "$BACKUP_FILE"
else
  mysql -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" < "$BACKUP_FILE"
fi

if [ $? -eq 0 ]; then
  echo "Database restoration successful!"
else
  echo "Database restoration failed!"
  exit 1
fi
