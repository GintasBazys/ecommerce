#!/bin/sh
# Nightly database backup to the Hetzner Storage Box (rsync over SSH, port 23): a Postgres dump (dump-db.sh), kept
# here and in <box>/ecommerce/db/ for BACKUP_KEEP_DAYS days. Uploaded files already live on the box (the
# medusa_static volume), so the box's snapshots protect those.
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
remote_folder=ecommerce/db

echo "$(date -u) dumping database"
./dump-db.sh backups/db
find backups/db -name 'db-*.dump*' -mtime +"$keep_days" -delete

echo "$(date -u) uploading to the Storage Box"
$ssh_command "$STORAGE_BOX" mkdir -p "$remote_folder"
# The box mirrors deletions only once this server has dumps of $keep_days days. A rebuilt server starts with an empty
# folder, and would otherwise erase every older dump there.
mirror=
if [ "$(ls backups/db | cut -c 1-11 | sort -u | wc -l)" -ge "$keep_days" ]; then mirror=--delete; fi
rsync -az $mirror --exclude "*.partial" -e "$ssh_command" backups/db/ "$STORAGE_BOX:$remote_folder/"

echo "$(date -u) backup finished"
