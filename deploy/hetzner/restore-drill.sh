#!/bin/sh
# Proves that a database backup can be restored: restores it into a throwaway Postgres container and prints what is
# in it. Nothing else is touched, and no readable copy of the data is written to disk (the database lives in memory).
#
# Run it on your own machine, where the private age key is, not on the server:
#   ./restore-drill.sh db-<stamp>.dump.age backup-key.txt
#   ./restore-drill.sh db-<stamp>.dump                      (a dump that is not encrypted)
# Needs Docker, and age for encrypted dumps.
set -eu

dump="${1:?usage: restore-drill.sh <dump file> [age key file]}"
key="${2:-}"
# The same major version as in docker-compose.yml.
image=postgres:16-alpine
container="ecommerce-restore-drill-$$"

[ -r "$dump" ] || { echo "Cannot read $dump" >&2; exit 1; }
case "$dump" in
    *.age) [ -n "$key" ] || { echo "$dump is encrypted: pass the age key file too" >&2; exit 1; } ;;
esac

read_dump() {
    if [ -n "$key" ]; then age -d -i "$key" "$dump"; else cat "$dump"; fi
}
query() {
    docker exec "$container" psql -v ON_ERROR_STOP=1 -U medusa -d medusa -At -F ': ' -c "$1"
}

trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
trap 'exit 1' INT TERM
docker run -d --name "$container" --network none --tmpfs /var/lib/postgresql/data \
    -e POSTGRES_USER=medusa -e POSTGRES_DB=medusa -e POSTGRES_PASSWORD=drill "$image" >/dev/null

# Over TCP: while the image sets itself up, Postgres answers on the socket only.
tries=0
until docker exec "$container" pg_isready -q -h 127.0.0.1 -U medusa -d medusa; do
    tries=$((tries + 1))
    [ "$tries" -lt 60 ] || { echo "Postgres did not start" >&2; exit 1; }
    sleep 1
done

echo "Restoring $dump"
# A wrong key or a cut-off file ends the input early, which pg_restore reports as an error.
if ! read_dump | docker exec -i "$container" pg_restore --exit-on-error --no-owner -U medusa -d medusa; then
    echo "FAILED: $dump could not be restored" >&2
    exit 1
fi

echo "Restored. Compare these with the admin:"
query "select 'products', count(*) from product where deleted_at is null
    union all select 'customers', count(*) from customer where deleted_at is null
    union all select 'orders', count(*) from \"order\" where deleted_at is null and not is_draft_order
    union all select 'translations', count(*) from translation where deleted_at is null"
query "select 'newest order', coalesce('#' || max(display_id) || ' at ' || max(created_at), 'none')
    from \"order\" where deleted_at is null and not is_draft_order"
