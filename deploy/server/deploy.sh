#!/usr/bin/env bash
# Paramis LMS — deploy for lms.paramistech.ir, following this server's conventions
# (same layout as site-vetpharm: /srv/sites/<name>, /etc/sites/<name>.env, /var/log/sites, own user, own nginx file).
# Touches NOTHING shared: own port (127.0.0.1:3107), own DB+role, own nginx zones (paramislms_*), nginx -t before reload.
# Usage: sudo SRC=/home/paramisadmin/paramis-lms bash deploy.sh
set -euo pipefail

NAME=paramis-lms
DOMAIN=lms.paramistech.ir
APP_PORT=${APP_PORT:-3107}
APP_USER=site-$NAME
BASE=/srv/sites/$NAME
SHARED=$BASE/shared
ENV_FILE=/etc/sites/$NAME.env
LOG=/var/log/sites
SRC=${SRC:-$(cd "$(dirname "$0")/../.." && pwd)}
REL=$BASE/releases/$(date +%Y%m%d%H%M%S)
CERT=/etc/ssl/paramistech/$NAME-selfsigned.crt
KEY=/etc/ssl/paramistech/$NAME-selfsigned.key
SITE=/etc/nginx/sites-available/$NAME.conf

log(){ echo -e "\n\033[1;34m==> $*\033[0m"; }

log "Pre-flight"
[ -f "$SRC/package.json" ] || { echo "SRC=$SRC is not the project folder"; exit 1; }
if ss -ltn "sport = :$APP_PORT" | grep -q LISTEN && ! systemctl is-active --quiet site-$NAME; then
  echo "Port $APP_PORT busy — use APP_PORT=xxxx"; exit 1; fi
grep -rqs "server_name[^;]*\b$DOMAIN\b" /etc/nginx/sites-enabled --exclude=$NAME.conf && { echo "$DOMAIN already defined in another nginx file"; exit 1; }
node -e 'process.exit(+process.versions.node.split(".")[0]>=20?0:1)' || { echo "Node >= 20 required"; exit 1; }

log "User & directories"
id $APP_USER >/dev/null 2>&1 || useradd --system --home-dir $SHARED --shell /usr/sbin/nologin $APP_USER
mkdir -p $BASE/releases $SHARED/uploads $SHARED/.npm /etc/sites $LOG /etc/ssl/paramistech
touch $LOG/$NAME.app.log; chown $APP_USER:$APP_USER $LOG/$NAME.app.log

cd /tmp
log "Database (own role + DB on cluster 14/main:5432)"
if [ ! -f $ENV_FILE ]; then
  DB_PASS=$(openssl rand -hex 24)
  sudo -u postgres psql -p 5432 -v ON_ERROR_STOP=1 -c "DO \$\$BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='paramis_lms') THEN CREATE ROLE paramis_lms LOGIN PASSWORD '$DB_PASS'; ELSE ALTER ROLE paramis_lms PASSWORD '$DB_PASS'; END IF; END\$\$;"
  sudo -u postgres psql -p 5432 -tAc "SELECT 1 FROM pg_database WHERE datname='paramis_lms'" | grep -q 1 || sudo -u postgres createdb -p 5432 -O paramis_lms paramis_lms
  cat > $ENV_FILE <<ENV
NODE_ENV=production
PORT=$APP_PORT
HOSTNAME=127.0.0.1
APP_URL=https://$DOMAIN
NEXT_PUBLIC_APP_URL=https://$DOMAIN
DATABASE_URL=postgres://paramis_lms:$DB_PASS@127.0.0.1:5432/paramis_lms
FILE_STORAGE_DIR=$SHARED/uploads
BBB_SERVER_URL=
BBB_SHARED_SECRET=
BBB_CHECKSUM_ALGORITHM=sha256
ENV
  chmod 640 $ENV_FILE; chown root:$APP_USER $ENV_FILE
fi

log "Build release $REL"
mkdir -p $REL
rsync -a --delete --exclude node_modules --exclude .next --exclude .env --exclude .git "$SRC"/ $REL/
chown -R $APP_USER:$APP_USER $BASE
cd /tmp
sudo -u $APP_USER env HOME=$SHARED npm_config_cache=$SHARED/.npm NODE_ENV=development npm_config_yes=false bash -c "cd $REL && \
  npm ci --include=dev --no-audit --no-fund && \
  npx --no-install tsc --noEmit && \
  npm test && \
  set -a && . $ENV_FILE && set +a && \
  npx --no-install drizzle-kit push --force && \
  npx --no-install tsx scripts/apply-rls.mts && \
  NODE_OPTIONS=--max-old-space-size=3072 npx --no-install next build && \
  npm prune --omit=dev --no-audit --no-fund"

log "Service site-$NAME"
PREV=$(readlink -f $BASE/current 2>/dev/null || true)
ln -sfn $REL $BASE/current
cat > /etc/systemd/system/site-$NAME.service <<UNIT
[Unit]
Description=Site $NAME ($DOMAIN)
After=network.target postgresql.service
Wants=postgresql.service

[Service]
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$BASE/current
EnvironmentFile=$ENV_FILE
Environment=HOME=$SHARED
ExecStart=$(command -v node) $BASE/current/node_modules/next/dist/bin/next start -H 127.0.0.1 -p $APP_PORT
Restart=always
RestartSec=3
StartLimitIntervalSec=0
MemoryMax=1500M
CPUQuota=300%
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$SHARED
StandardOutput=append:$LOG/$NAME.app.log
StandardError=append:$LOG/$NAME.app.log

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable site-$NAME >/dev/null; systemctl restart site-$NAME
for i in $(seq 1 40); do curl -fsS http://127.0.0.1:$APP_PORT/api/health >/dev/null 2>&1 && break; sleep 1; done
if ! curl -fsS http://127.0.0.1:$APP_PORT/api/health; then
  echo "Health check failed"; tail -40 $LOG/$NAME.app.log
  [ -n "$PREV" ] && { ln -sfn $PREV $BASE/current; systemctl restart site-$NAME; echo "Auto-rolled back to $PREV"; }
  exit 1
fi

log "Origin certificate (self-signed, ArvanCloud edge serves the public cert — same as inventory.paramistech.ir)"
[ -f $CERT ] || openssl req -x509 -nodes -newkey rsa:2048 -days 3650 -subj "/CN=$DOMAIN" -addext "subjectAltName=DNS:$DOMAIN" -keyout $KEY -out $CERT
chmod 600 $KEY

log "Nginx site (own file, own zones)"
cat > $SITE <<NGX
# $NAME — managed by paramis-lms/deploy/server/deploy.sh. Own zones/variables only (paramislms_*).
geo \$paramislms_from_cdn {
  default 0;
  185.143.232.0/22 1; 188.229.116.16/30 1; 94.101.182.0/27 1; 2.144.3.128/28 1;
  37.32.16.0/27 1; 37.32.17.0/27 1; 37.32.18.0/27 1; 37.32.19.0/27 1; 185.215.232.0/22 1;
  178.131.120.48/28 1; 94.101.183.0/28 1; 78.157.36.112/28 1; 95.38.61.80/28 1; 193.24.119.0/29 1;
}
map \$paramislms_from_cdn \$paramislms_client_ip { 1 \$http_ar_real_ip; default \$remote_addr; }
map \$paramislms_client_ip \$paramislms_rl_key { "" \$remote_addr; default \$paramislms_client_ip; }
limit_req_zone \$paramislms_rl_key zone=paramislms_req:10m rate=20r/s;
limit_req_zone \$paramislms_rl_key zone=paramislms_api:10m rate=10r/s;
upstream paramislms_app { server 127.0.0.1:$APP_PORT; keepalive 16; }

server {
  listen 80; listen [::]:80;
  server_name $DOMAIN;
  server_tokens off;
  location ^~ /.well-known/acme-challenge/ { root /var/www/html; }
  location / { return 301 https://\$host\$request_uri; }
}
server {
  listen 443 ssl http2; listen [::]:443 ssl http2;
  server_name $DOMAIN;
  server_tokens off;
  ssl_certificate     $CERT;
  ssl_certificate_key $KEY;
  ssl_protocols TLSv1.2 TLSv1.3;
  access_log $LOG/$NAME.access.log;
  error_log  $LOG/$NAME.error.log;
  client_max_body_size 200m;
  gzip on; gzip_vary on; gzip_comp_level 5; gzip_min_length 1024; gzip_proxied any;
  gzip_types text/plain text/css application/javascript application/json application/manifest+json image/svg+xml;
  proxy_http_version 1.1;
  proxy_set_header Host \$host;
  proxy_set_header X-Forwarded-Proto https;
  proxy_set_header X-Real-IP \$paramislms_client_ip;
  proxy_set_header X-Forwarded-For \$paramislms_client_ip;
  proxy_set_header Upgrade \$http_upgrade;
  proxy_set_header Connection \$http_connection;
  proxy_read_timeout 120s;
  location /_next/static/ { proxy_pass http://paramislms_app; add_header Cache-Control "public, max-age=31536000, immutable" always; }
  location = /sw.js { proxy_pass http://paramislms_app; add_header Cache-Control "no-cache" always; }
  location = /api/health { proxy_pass http://paramislms_app; access_log off; }
  location = /api/v1/bbb/analytics { proxy_pass http://paramislms_app; }
  location /api/ { limit_req zone=paramislms_api burst=40 nodelay; limit_req_status 429; proxy_pass http://paramislms_app; }
  location / { limit_req zone=paramislms_req burst=80 nodelay; limit_req_status 429; proxy_pass http://paramislms_app; }
}
NGX
ln -sfn $SITE /etc/nginx/sites-enabled/$NAME.conf
if nginx -t; then systemctl reload nginx; else rm -f /etc/nginx/sites-enabled/$NAME.conf; echo "nginx test failed — site disabled, others untouched"; exit 1; fi

log "Keep last 3 releases"
ls -1dt $BASE/releases/* | tail -n +4 | xargs -r rm -rf

log "Local checks"
curl -sk -o /dev/null -w "https via nginx: %{http_code}
" --resolve $DOMAIN:443:127.0.0.1 https://$DOMAIN/api/health
echo "Done. In ArvanCloud: DNS record 'lms' → 87.107.40.130 (proxied/cloud ON), SSL/TLS origin protocol: HTTPS."
