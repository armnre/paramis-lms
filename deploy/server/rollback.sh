#!/usr/bin/env bash
# Switch back to the previous release. Usage: sudo bash rollback.sh
set -euo pipefail
BASE=/srv/sites/paramis-lms
CUR=$(readlink -f $BASE/current)
PREV=$(ls -1dt $BASE/releases/* | grep -v "^$CUR$" | head -1)
[ -n "$PREV" ] || { echo "No previous release."; exit 1; }
ln -sfn "$PREV" $BASE/current
systemctl restart site-paramis-lms
echo "Rolled back to $PREV"
