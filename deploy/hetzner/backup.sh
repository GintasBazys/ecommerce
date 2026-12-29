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
# Never with --delete: a rebuilt server starts with an empty folder, and would erase every older dump on the box.
rsync -az --exclude "*.partial" -e "$ssh_command" backups/db/ "$STORAGE_BOX:$remote_folder/"

# Dumps are named by their time, so they sort by age. The newest $keep_days of them stay however old they are, so a
# server that made no backups for a while doesn't delete the last ones there are.
oldest_kept="db-$(date -u -d "-$keep_days days" +%Y%m%dT%H%M%SZ)"
remote_files="$($ssh_command "$STORAGE_BOX" ls "$remote_folder")"
expired="$(printf '%s\n' "$remote_files" | grep -E '^db-[0-9]{8}T[0-9]{6}Z\.dump(\.age)?$' | sort -r |
    awk -v keep="$keep_days" -v oldest="$oldest_kept" 'NR > keep && $0 < oldest')"
for name in $expired; do
    echo "$(date -u) deleting $name from the Storage Box"
    $ssh_command "$STORAGE_BOX" rm "$remote_folder/$name"
done

echo "$(date -u) backup finished"
