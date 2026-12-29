#!/bin/sh
# Dumps the database (custom format, for pg_restore) into a folder and prints the file's name. backup.sh and deploy.sh
# use it. Dumps hold customer data: with BACKUP_AGE_RECIPIENT set in .env, only the holder of the matching private key
# can read them, so neither the server nor the Storage Box keeps a readable copy.
#
# Usage: ./dump-db.sh <folder>
set -eu
umask 077
folder="${1:?usage: dump-db.sh <folder>}"
cd "$(dirname "$0")"
. ./.env

mkdir -p "$folder"
file="$folder/db-$(date -u +%Y%m%dT%H%M%SZ).dump"
dump() {
    docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom'
}

if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
    file="$file.age"
    trap 'rm -f "$file.partial" "$file.failed"' EXIT
    # sh has no pipefail: record a failed dump so a truncated file is never kept as a backup.
    { dump || touch "$file.failed"; } | age -r "$BACKUP_AGE_RECIPIENT" > "$file.partial"
    if [ -e "$file.failed" ]; then
        echo "$(date -u) pg_dump failed" >&2
        exit 1
    fi
else
    echo "$(date -u) warning: BACKUP_AGE_RECIPIENT is not set; the dump is not encrypted" >&2
    trap 'rm -f "$file.partial"' EXIT
    dump > "$file.partial"
fi
mv "$file.partial" "$file"
echo "$file"
