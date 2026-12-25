#!/usr/bin/env bash
# Takes a backup of a database with two players, restores it into an empty one,
# and compares every row. Then checks what must be refused: a project that
# already has players, an empty database, and one whose rows cannot all be read.
#
# A backup nobody has restored is a hope. CI runs this on every pull request.
# Usage: scripts/db-backup.test.sh   (needs Docker)
set -euo pipefail
cd "$(dirname "$0")/.."

# shellcheck source=scripts/pg-lib.sh
source scripts/pg-lib.sh

SOURCE=chesstrainer-backup-source TARGET=chesstrainer-backup-target
export BACKUP_CONTAINER=chesstrainer-backup-test BACKUP_PORT=55437
BACKUP_DIR=$(mktemp -d)
export BACKUP_DIR PGPASSWORD=test PGSSLMODE=disable
LOG="$BACKUP_DIR/log"

cleanup() {
  docker rm -f "$SOURCE" "$TARGET" "$BACKUP_CONTAINER" >/dev/null 2>&1 || true
  rm -rf "$BACKUP_DIR"
}
trap cleanup EXIT

fail() { echo "FAIL  $1" >&2; [ -f "$LOG" ] && cat "$LOG" >&2; exit 1; }
sql() { docker exec -i "$1" psql -U postgres -d chesstrainer -q -v ON_ERROR_STOP=1 -At; }
url() { echo "postgres://postgres@$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$1")/chesstrainer"; }
backups() { find "$BACKUP_DIR" -name '*.dump' | wc -l | tr -d ' '; }

# The columns of Supabase's auth tables that make a restore harder than a copy:
# one the bootstrap does not have, one Postgres computes itself.
auth_like_supabase() {
  sql "$1" <<'SQL'
alter table auth.users add column encrypted_password text,
  add column confirmed_at timestamptz generated always as (created_at) stored;
create table auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  provider text not null
);
SQL
}

rows() {
  docker exec "$1" pg_dump -U postgres -d chesstrainer --data-only --inserts \
    --table='public.*' --table=auth.users --table=auth.identities | grep '^INSERT' | sort
}

pg_up "$SOURCE" 55435 >/dev/null
pg_up "$TARGET" 55436 >/dev/null
auth_like_supabase "$SOURCE"
auth_like_supabase "$TARGET"

# The second name carries an accent and the chosen avatar; the sign-up trigger
# makes both profiles, and XP is what a trigger firing on restore would reset.
sql "$SOURCE" <<'SQL'
insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'a@example.test', 'hash-a', '{"username":"Capablanca"}'),
  ('00000000-0000-0000-0000-000000000002', 'b@example.test', 'hash-b', '{"username":"Zoé"}');
insert into auth.identities (user_id, provider) select id, 'email' from auth.users;
insert into public.progression (user_id, xp) select id, 1234 from auth.users
  on conflict (user_id) do update set xp = excluded.xp;
insert into public.photo_reports (reporter, target, photo_path)
  values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'x.jpg');
SQL
[ "$(rows "$SOURCE" | wc -l)" -ge 9 ] || fail "the source was not filled"
[ "$(docker inspect -f '{{len .Mounts}}' "$SOURCE")" = 0 ] || fail "the data outlives the container"

days_ago() { date -v-"$1"d +%Y%m%d%H%M 2>/dev/null || date -d "$1 days ago" +%Y%m%d%H%M; }
touch -t "$(days_ago 23)" "$BACKUP_DIR/chesstrainer-due.dump" "$BACKUP_DIR/mine.dump"
touch -t "$(days_ago 22)" "$BACKUP_DIR/chesstrainer-recent.dump"
touch "$BACKUP_DIR/unverified.killed"
if SUPABASE_DB_URL=postgres://postgres@nowhere.invalid/x bash scripts/db-backup.sh >"$LOG" 2>&1; then
  fail "a backup of an unreachable database"
fi
[ ! -e "$BACKUP_DIR/chesstrainer-due.dump" ] || fail "a backup that failed kept an expired copy"
[ ! -e "$BACKUP_DIR/unverified.killed" ] || fail "a partial copy was left from an earlier run"
[ -e "$BACKUP_DIR/chesstrainer-recent.dump" ] || fail "a copy was deleted too early"
rm "$BACKUP_DIR/chesstrainer-recent.dump"

SUPABASE_DB_URL=$(url "$SOURCE") bash scripts/db-backup.sh >"$LOG" 2>&1 || fail "the backup"
[ -e "$BACKUP_DIR/mine.dump" ] || fail "a file that is not a backup was deleted"
FILE=$(find "$BACKUP_DIR" -name 'chesstrainer-*.dump')
[ -z "$(find "$FILE" -perm -040 -o -perm -004)" ] || fail "others can read the backup"
echo "ok    backed up, checked, and the expired copy deleted"

RESTORE_DB_URL=$(url "$TARGET") bash scripts/db-restore.sh "$FILE" --to-project >"$LOG" 2>&1 ||
  fail "the restore"
diff <(rows "$SOURCE") <(rows "$TARGET") || fail "the restored rows differ"
echo "ok    restored into an empty project, row for row"

if RESTORE_DB_URL=$(url "$TARGET") bash scripts/db-restore.sh "$FILE" --to-project >"$LOG" 2>&1; then
  fail "a project with players was written to"
fi
grep -q 'already has players' "$LOG" || fail "refused for another reason"
echo "ok    a project that has players is refused"

if SUPABASE_DB_URL=postgres://postgres@/chesstrainer bash scripts/db-backup.sh >"$LOG" 2>&1; then
  fail "a backup without a single account was kept"
fi
grep -q 'No account in' "$LOG" || fail "refused for another reason"
echo "ok    a backup without a single account is refused"

# `set -m` gives the backup a process group, so that the signal reaches every
# command it is running, as closing the terminal would. SIGTERM and not SIGINT,
# which a shell started in the background ignores.
set -m
# By "restoring", the partial copy holds the players and so does the container.
LOG="$BACKUP_DIR/interrupted.log"
touch "$LOG"
SUPABASE_DB_URL=$(url "$SOURCE") bash scripts/db-backup.sh >"$LOG" 2>&1 &
RUN=$!
set +m
until grep -q '^restoring' "$LOG" || ! kill -0 "$RUN" 2>/dev/null; do sleep 0.05; done
kill -TERM -- "-$RUN"
wait "$RUN" && fail "an interrupted backup reported success"
[ -z "$(find "$BACKUP_DIR" -name 'unverified.*')" ] || fail "an interrupted backup left a partial copy"
if docker inspect "$BACKUP_CONTAINER" >/dev/null 2>&1; then fail "an interrupted backup left its database"; fi
echo "ok    an interrupted backup leaves nothing behind"

# A role held to row-level security sees only some of the rows.
sql "$SOURCE" <<'SQL'
create role blinkered login password 'test' ;
grant usage on schema public, auth to blinkered;
grant select on all tables in schema public, auth to blinkered;
SQL
BEFORE=$(backups)
if SUPABASE_DB_URL=$(url "$SOURCE" | sed 's/postgres@/blinkered@/') bash scripts/db-backup.sh >"$LOG" 2>&1; then
  fail "a backup of rows hidden by row-level security was kept"
fi
[ "$(backups)" = "$BEFORE" ] || fail "a failed backup left a file"
echo "ok    a backup that cannot read every row is not kept"
