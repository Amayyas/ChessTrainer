#!/usr/bin/env bash
# Backs up the production database to a file on this machine, and keeps the file
# only once it has been restored into a throwaway Postgres with as many rows in
# every table. Supabase's free plan makes no backup of its own.
#
# The file holds every player's email address and password hash. It is written
# outside the repository, readable by its owner alone, and deleted before it is
# KEEP_DAYS old, which is what the privacy page promises. That holds as long as
# this runs every week.
#
# Usage: scripts/db-backup.sh      (needs Docker; asks for the database password)
# See docs/backups.md.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

# shellcheck source=scripts/backup-lib.sh
source scripts/backup-lib.sh

DIR=${BACKUP_DIR:-$HOME/ChessTrainer-backups}
KEEP_DAYS=30

DB_URL=${SUPABASE_DB_URL:-$(cat supabase/.temp/pooler-url 2>/dev/null || true)}
[ -n "$DB_URL" ] || {
  echo "Set SUPABASE_DB_URL to the project's session pooler address, without its password." >&2
  exit 1
}

mkdir -p "$DIR"
# First, so that a backup that fails still deletes what is due. A copy goes a week
# early: the next weekly run would find it past the limit.
find "$DIR" -maxdepth 1 -name 'chesstrainer-*.dump' -mtime +$((KEEP_DAYS - 8)) \
  -exec echo "deleted, it would pass $KEEP_DAYS days within the week:" {} \; -delete
# Left by a run that was killed outright.
rm -f "$DIR"/unverified.*

# Before anything is written: on macOS, Ctrl-C at this prompt skips the cleanup.
ask_password "${DB_URL##*@}"

PARTIAL=$(mktemp "$DIR/unverified.XXXXXX")
cleanup() {
  rm -f "$PARTIAL"
  docker rm -f "$BACKUP_CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "starting a throwaway Postgres"
backup_pg_up

echo "reading ${DB_URL##*@}"
in_pg pg_dump "$DB_URL" --format=custom --no-owner --no-acl \
  --table='public.*' --table=auth.users --table=auth.identities >"$PARTIAL"
EXPECTED=$(count_remotely "$DB_URL")

echo "restoring the copy to check it"
load_locally "$PARTIAL"
RESTORED=$(count_locally)

if [ "$EXPECTED" != "$RESTORED" ]; then
  echo "The copy does not match the database, so it was not kept. If a player was" >&2
  echo "active meanwhile, run this again. (< database, > copy)" >&2
  diff <(echo "$EXPECTED") <(echo "$RESTORED") >&2 || true
  exit 1
fi

# An address without a host reaches the throwaway container itself, which matches
# its own empty copy perfectly.
if grep -qx 'auth.users|0' <<<"$RESTORED"; then
  echo "No account in ${DB_URL##*@}, so nothing was kept. Is it the right database?" >&2
  exit 1
fi

FILE="$DIR/chesstrainer-$(date +%Y-%m-%d-%H%M%S).dump"
mv "$PARTIAL" "$FILE"

echo "$RESTORED" | column -t -s '|'
echo "kept $FILE"
