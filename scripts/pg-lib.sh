# shellcheck shell=bash
# Shared by rls-db.sh, gen-db-types.sh and backup-lib.sh — source it, do not run
# it.
#
# `pg_up <container-name> <host-port>` removes any old container of that name,
# starts postgres:17-alpine (production's major version), waits for the real
# server, and applies the bootstrap plus every migration in the order a fresh
# Supabase project would. It answers on this machine only and keeps its data in
# memory, since a backup loaded into it holds real players' addresses: the image
# would otherwise leave a volume behind for each container removed.
# The container is left running; the caller decides when to remove it.

pg_up() {
  local name="$1" port="$2"
  local root
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

  docker rm -f "$name" >/dev/null 2>&1 || true
  docker run -d --name "$name" --tmpfs /var/lib/postgresql/data \
    -e POSTGRES_PASSWORD=test -e POSTGRES_DB=chesstrainer \
    -p "127.0.0.1:$port":5432 postgres:17-alpine >/dev/null

  # The default socket check passes against initdb's throwaway server moments
  # before it is torn down ("the database system is shutting down"). That server
  # has listen_addresses empty, so a TCP check (-h localhost) only ever reaches
  # the real one, and querying the target database confirms it was created.
  printf 'waiting for postgres'
  local ready='' _
  for _ in $(seq 1 60); do
    if docker exec "$name" pg_isready -h localhost -U postgres -d chesstrainer -q; then
      ready=1
      break
    fi
    printf '.'
    sleep 1
  done
  echo
  [ -n "$ready" ] || {
    echo "postgres did not accept TCP connections within 60s" >&2
    return 1
  }

  # Each `drop … if exists` says what it did not find: only errors are news.
  local file quiet='PGOPTIONS=-c client_min_messages=error'
  docker cp "$root/supabase/tests/bootstrap.sql" "$name":/tmp/apply.sql >/dev/null
  docker exec -i -e "$quiet" "$name" psql -U postgres -d chesstrainer -v ON_ERROR_STOP=1 -q -f /tmp/apply.sql
  for file in "$root"/supabase/migrations/*.sql; do
    echo "applying $(basename "$file")"
    docker cp "$file" "$name":/tmp/apply.sql >/dev/null
    docker exec -i -e "$quiet" "$name" psql -U postgres -d chesstrainer -v ON_ERROR_STOP=1 -q -f /tmp/apply.sql
  done
}
