#!/bin/bash
# Backup MySQL Database Script

# Load environment variables from .env
if [ -f .env ]; then
  export $(cat .env | xargs)
fi

DB_USER=${DB_USERNAME:-root}
DB_PASS=${DB_PASSWORD:-}
DB_NAME=${DB_DATABASE:-super_ecommerce}
DB_HOST=${DB_HOST:-localhost}
BACKUP_DIR="./backups"
DATE=$(date +"%Y-%m-%d_%H-%M-%S")
BACKUP_FILE="$BACKUP_DIR/${DB_NAME}_backup_$DATE.sql"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

echo "Starting backup of database: $DB_NAME..."

# Run mysqldump
if [ -z "$DB_PASS" ]; then
  mysqldump -h "$DB_HOST" -u "$DB_USER" "$DB_NAME" > "$BACKUP_FILE"
else
  mysqldump -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" > "$BACKUP_FILE"
fi

if [ $? -eq 0 ]; then
  echo "Backup successful! Saved to $BACKUP_FILE"
else
  echo "Backup failed!"
  exit 1
fi
