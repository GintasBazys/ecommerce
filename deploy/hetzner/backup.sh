#!/bin/sh
# Nightly database backup to the Hetzner Storage Box (rsync over SSH, port 23): a Postgres dump
# (custom format, for pg_restore). The last BACKUP_KEEP_DAYS days are kept here and mirrored to
# <box>/ecommerce/db/. Uploaded files already live on the box (the medusa_static volume), so the
# box's snapshots protect those.
#
# Settings in .env:
#   STORAGE_BOX=u123456@u123456.your-storagebox.de
#   STORAGE_BOX_KEY=/root/.ssh/storagebox        (private key whose public key is on the box)
#   BACKUP_AGE_RECIPIENT=age1...                  (recommended: encrypt dumps with this age public key;
#                                                  keep the private key off the server)
# Run from cron, for example: 15 3 * * * /opt/ecommerce/backup.sh >> /var/log/ecommerce-backup.log 2>&1
set -eu
cd "$(dirname "$0")"

. ./.env
: "${STORAGE_BOX:?set STORAGE_BOX in .env}"
: "${STORAGE_BOX_KEY:?set STORAGE_BOX_KEY in .env}"
keep_days="${BACKUP_KEEP_DAYS:-14}"
ssh_command="ssh -p 23 -i $STORAGE_BOX_KEY -o BatchMode=yes"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p backups/db
echo "$(date -u) dumping database"
dump() {
    docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom'
}
# Dumps hold customer data. With a recipient set, only the holder of the matching private key can
# read them, so neither the server nor the Storage Box keeps a readable copy.
if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
    file="backups/db/db-$stamp.dump.age"
    # sh has no pipefail: record a failed dump so a truncated file is never kept as a backup.
    { dump || touch "$file.failed"; } | age -r "$BACKUP_AGE_RECIPIENT" > "$file.partial"
    if [ -e "$file.failed" ]; then
        rm -f "$file.failed" "$file.partial"
        echo "$(date -u) pg_dump failed" >&2
        exit 1
    fi
else
    echo "$(date -u) warning: BACKUP_AGE_RECIPIENT is not set; the dump is not encrypted" >&2
    file="backups/db/db-$stamp.dump"
    dump > "$file.partial"
fi
mv "$file.partial" "$file"
find backups/db -name 'db-*.dump*' -mtime +"$keep_days" -delete

echo "$(date -u) uploading to the Storage Box"
$ssh_command "$STORAGE_BOX" mkdir -p ecommerce/db
rsync -az --delete --exclude "*.partial" -e "$ssh_command" backups/db/ "$STORAGE_BOX:ecommerce/db/"

echo "$(date -u) backup finished"
