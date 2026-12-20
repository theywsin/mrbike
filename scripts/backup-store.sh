#!/bin/sh
set -eu

if [ "$#" -ne 2 ]; then
  echo "Usage: scripts/backup-store.sh <new backup directory> <media directory>" >&2
  exit 2
fi
backup=$1
media=$2
umask 077
test -d "$media"
mkdir "$backup"
docker compose exec -T db sh -ec 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > "$backup/store.dump"
tar -C "$media" -czf "$backup/media.tar.gz" .
docker compose images app --format json > "$backup/app-image.json"
touch "$backup/complete"
