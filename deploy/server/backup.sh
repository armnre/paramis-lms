#!/usr/bin/env bash
# Daily DB + uploads backup (keeps 14 days). Cron: 30 3 * * * root bash /srv/sites/paramis-lms/current/deploy/server/backup.sh
set -euo pipefail
DIR=/var/backups/paramis-lms; mkdir -p $DIR
TS=$(date +%F-%H%M)
sudo -u postgres pg_dump -Fc paramis_lms > $DIR/db-$TS.dump
tar -czf $DIR/uploads-$TS.tgz -C /srv/sites/paramis-lms/shared uploads
find $DIR -type f -mtime +14 -delete
echo "Backup ok: $DIR/*-$TS*"
