#!/usr/bin/env bash
# Dumps the database (custom format, for pg_restore) into a folder and prints the file's name. backup.sh and deploy.sh
# use it. Dumps hold customer data: with BACKUP_AGE_RECIPIENT set in .env, only the holder of the matching private key
# can read them, so neither the server nor the Storage Box keeps a readable copy.
#
# Usage: ./dump-db.sh <folder>
# bash for pipefail: a dump that breaks off must fail, not be kept as a backup.
set -euo pipefail
umask 077
folder="${1:?usage: dump-db.sh <folder>}"
cd "$(dirname "$0")"
. ./.env

mkdir -p "$folder"
file="$folder/db-$(date -u +%Y%m%dT%H%M%SZ).dump"
if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
    file="$file.age"
    encrypt=(age -r "$BACKUP_AGE_RECIPIENT")
else
    echo "$(date -u) warning: BACKUP_AGE_RECIPIENT is not set; the dump is not encrypted" >&2
    encrypt=(cat)
fi

trap 'rm -f "$file.partial"' EXIT
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' |
    "${encrypt[@]}" > "$file.partial"
mv "$file.partial" "$file"
echo "$file"
