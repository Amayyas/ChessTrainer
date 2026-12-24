#!/usr/bin/env bash
# Opens a backup made by db-backup.sh.
#
#   scripts/db-restore.sh <file>
#     Loads it into a Postgres on this machine and leaves it running, to look at
#     or to copy a few rows back from. Touches nothing else.
#
#   RESTORE_DB_URL=<address, without its password> scripts/db-restore.sh <file> --to-project
#     Then loads it into a Supabase project that has the migrations and no
#     player yet. It refuses any other: it adds rows, and never replaces one.
#
# See docs/backups.md.
set -euo pipefail

FILE=$(cd "$(dirname "${1:?usage: db-restore.sh <file> [--to-project]}")" && pwd)/$(basename "$1")
MODE=${2:-}
cd "$(dirname "$0")/.."

# shellcheck source=scripts/backup-lib.sh
source scripts/backup-lib.sh

[ -f "$FILE" ] || { echo "no such file: $FILE" >&2; exit 1; }

case "$MODE" in
  '') ;;
  --to-project)
    : "${RESTORE_DB_URL:?set RESTORE_DB_URL to the address of the project to fill}"
    trap 'docker rm -f "$BACKUP_CONTAINER" >/dev/null 2>&1 || true' EXIT
    ask_password "${RESTORE_DB_URL##*@}"
    ;;
  *) echo "unknown option: $MODE" >&2; exit 1 ;;
esac

echo "loading the backup into a local Postgres"
pg_up "$BACKUP_CONTAINER" "$BACKUP_PORT" >/dev/null
load_locally "$FILE"
ROWS=$(count_locally)
echo "$ROWS" | column -t -s '|'

if [ -z "$MODE" ]; then
  echo
  echo "open it:   docker exec -it $BACKUP_CONTAINER psql -U postgres -d chesstrainer"
  echo "delete it: docker rm -f $BACKUP_CONTAINER"
  exit 0
fi

PLAYERS=$(in_pg psql "$RESTORE_DB_URL" -At -v ON_ERROR_STOP=1 -c \
  'select (select count(*) from auth.users) + (select count(*) from public.profiles)')
[ "$PLAYERS" = 0 ] || {
  echo "${RESTORE_DB_URL##*@} already has players. Nothing was written." >&2
  exit 1
}

echo "restoring into ${RESTORE_DB_URL##*@}"
load_rows in_pg "$RESTORE_DB_URL"

if [ "$ROWS" != "$(count_remotely "$RESTORE_DB_URL")" ]; then
  echo "Loaded, but the row counts differ from the backup's. Check before opening the site." >&2
  exit 1
fi
echo "restored, with as many rows as the backup in every table"
