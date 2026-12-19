#!/usr/bin/env bash
# Removes ONLY Paramis LMS. DB & uploads kept unless PURGE=1.
set -euo pipefail
systemctl disable --now site-paramis-lms 2>/dev/null || true
rm -f /etc/systemd/system/site-paramis-lms.service /etc/nginx/sites-enabled/paramis-lms.conf /etc/nginx/sites-available/paramis-lms.conf
systemctl daemon-reload; nginx -t && systemctl reload nginx
if [ "${PURGE:-0}" = 1 ]; then
  sudo -u postgres dropdb -p 5432 --if-exists paramis_lms; sudo -u postgres dropuser -p 5432 --if-exists paramis_lms
  rm -rf /srv/sites/paramis-lms /etc/sites/paramis-lms.env; userdel site-paramis-lms 2>/dev/null || true
fi
echo "Paramis LMS removed; other sites untouched."
