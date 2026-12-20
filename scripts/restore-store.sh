#!/bin/sh
set -eu

if [ "$#" -ne 3 ]; then
  echo "Usage: scripts/restore-store.sh <backup directory> <new database name> <new media directory>" >&2
  exit 2
fi
backup=$1
database=$2
media=$3
case "$database" in
  restore_*) ;;
  *) echo "Use a new database name starting with restore_" >&2; exit 2 ;;
esac
case "$database" in
  *[!a-z0-9_]*) exit 2 ;;
esac
test "${#database}" -le 63
test -f "$backup/complete"
umask 077
mkdir "$media"
docker compose exec -T db sh -ec '
  test "$1" != "$POSTGRES_DB"
  createdb -U "$POSTGRES_USER" "$1"
' restore "$database"
docker compose exec -T db sh -ec '
  pg_restore --exit-on-error --single-transaction --no-owner -U "$POSTGRES_USER" -d "$1"
' restore "$database" < "$backup/store.dump"
tar -C "$media" -xzf "$backup/media.tar.gz"
