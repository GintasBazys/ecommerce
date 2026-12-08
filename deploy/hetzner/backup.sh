#!/bin/sh
# Nightly database backup to the Hetzner Storage Box (rsync over SSH, port 23): a Postgres dump
# (custom format, for pg_restore). The last BACKUP_KEEP_DAYS days are kept here and mirrored to
# <box>/ecommerce/db/. Uploaded files already live on the box (the medusa_static volume), so the
# box's snapshots protect those.
#
# Settings in .env:
#   STORAGE_BOX=u123456@u123456.your-storagebox.de
#   STORAGE_BOX_KEY=/root/.ssh/storagebox        (private key whose public key is on the box)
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
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "backups/db/db-$stamp.dump.partial"
mv "backups/db/db-$stamp.dump.partial" "backups/db/db-$stamp.dump"
find backups/db -name 'db-*.dump*' -mtime +"$keep_days" -delete

echo "$(date -u) uploading to the Storage Box"
$ssh_command "$STORAGE_BOX" mkdir -p ecommerce/db
rsync -az --delete --exclude "*.partial" -e "$ssh_command" backups/db/ "$STORAGE_BOX:ecommerce/db/"

echo "$(date -u) backup finished"
