# shellcheck shell=bash
# Shared by db-backup.sh and db-restore.sh — source it, do not run it.
#
# Every Postgres tool runs inside one throwaway container, so nothing but Docker
# has to be installed and pg_dump is always production's major version.

# shellcheck source=scripts/pg-lib.sh
source scripts/pg-lib.sh

BACKUP_CONTAINER=${BACKUP_CONTAINER:-chesstrainer-backup}
BACKUP_PORT=${BACKUP_PORT:-55434}
LOCAL_DB=postgres://postgres:test@localhost/chesstrainer

# Asks for the password rather than taking it as an argument, which would leave
# it in the shell history and in the process list.
ask_password() {
  if [ -z "${PGPASSWORD:-}" ]; then
    read -rsp "Database password for $1: " PGPASSWORD
    echo
  fi
  export PGPASSWORD
}

# `in_pg <command...>` runs in the container. A remote server has to prove it is
# Supabase's before it is sent the password: encryption alone would hand it, and
# every player's address, to whoever answers on a hostile network.
in_pg() {
  docker exec -i -e PGPASSWORD -e PGSSLMODE="${PGSSLMODE:-verify-full}" \
    -e PGSSLROOTCERT=/tmp/supabase-ca.crt "$BACKUP_CONTAINER" "$@"
}

backup_pg_up() {
  pg_up "$BACKUP_CONTAINER" "$BACKUP_PORT" >/dev/null
  docker cp scripts/supabase-ca.crt "$BACKUP_CONTAINER":/tmp/supabase-ca.crt >/dev/null
}

in_local_pg() {
  docker exec -i -e PGSSLMODE=disable "$BACKUP_CONTAINER" "$@"
}

# One "table|rows" line per table a backup carries.
COUNT_ROWS="select format('select %L, count(*) from %I.%I;', schemaname || '.' || tablename, schemaname, tablename)
  from pg_tables
  where schemaname = 'public' or (schemaname = 'auth' and tablename in ('users', 'identities'))
  order by 1 \gexec"

# Loads the rows of /tmp/backup.dump into a database that already has the
# schema, all or nothing. Triggers stay off: the sign-up trigger would create the
# profiles the backup is about to insert.
#
# pg_restore writes a file rather than a pipe: were it to die halfway, psql would
# commit the half it had read.
load_rows() {
  local run="$1" url="$2"
  in_local_pg pg_restore --data-only --no-owner --no-acl -f /tmp/rows.sql /tmp/backup.dump
  "$run" psql "$url" -q -o /dev/null -v ON_ERROR_STOP=1 --single-transaction \
    -c 'set session_replication_role = replica' -f /tmp/rows.sql
}

# Loads a backup into the throwaway container, over the schema the migrations
# build. auth.users comes from the backup itself, since bootstrap.sql recreates
# only the few columns the migrations name.
load_locally() {
  local file="$1"
  docker cp "$file" "$BACKUP_CONTAINER":/tmp/backup.dump >/dev/null
  in_local_pg psql "$LOCAL_DB" -q -v ON_ERROR_STOP=1 \
    -c 'set client_min_messages = warning' -c 'drop table auth.users cascade'
  in_local_pg pg_restore --section=pre-data --schema=auth --no-owner --no-acl \
    --exit-on-error -d "$LOCAL_DB" /tmp/backup.dump
  load_rows in_local_pg "$LOCAL_DB"

  local orphans
  orphans=$(in_local_pg psql "$LOCAL_DB" -At -v ON_ERROR_STOP=1 -c \
    'select count(*) from public.profiles p where not exists (select from auth.users u where u.id = p.id)')
  [ "$orphans" = 0 ] || {
    echo "$orphans profile(s) have no account in this backup" >&2
    return 1
  }
}

count_locally() { in_local_pg psql "$LOCAL_DB" -At -v ON_ERROR_STOP=1 <<<"$COUNT_ROWS"; }
count_remotely() { in_pg psql "$1" -At -v ON_ERROR_STOP=1 <<<"$COUNT_ROWS"; }
