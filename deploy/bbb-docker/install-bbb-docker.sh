#!/usr/bin/env bash
# BigBlueButton 3.0 on a SHARED server, isolated in Docker (bigbluebutton/docker), behind the existing nginx.
# - BBB's own nginx listens on 127.0.0.1:48087 only; the host nginx proxies meet.paramistech.ir to it.
# - No Greenlight, no built-in HTTPS proxy, no coturn on 443 → ports 80/443 stay owned by the host nginx.
# - Opens only: UDP 16384-32768 (WebRTC media) and 3478 tcp/udp (TURN).
# - Aborts before starting anything if a needed port is already taken.
# IMPORTANT: meet.paramistech.ir must be DNS-only in ArvanCloud (cloud/proxy OFF) → A record 87.107.40.130,
# because audio/video goes directly to the server IP; a CDN cannot carry WebRTC.
# Usage: sudo bash install-bbb-docker.sh            (preflight + install)
#        sudo CHECK_ONLY=1 bash install-bbb-docker.sh   (preflight only, changes nothing)
set -euo pipefail

DOMAIN=${BBB_DOMAIN:-meet.paramistech.ir}
EXT_IP=${EXT_IP:-87.107.40.130}
DIR=/srv/bbb-docker
TAG=${BBB_DOCKER_TAG:-v3.0.39}
SITE=/etc/nginx/sites-available/bbb-meet.conf
LMS_ENV=/etc/sites/paramis-lms.env
log(){ echo -e "\n\033[1;34m==> $*\033[0m"; }

log "Preflight"
[ "$(lsb_release -rs)" = "22.04" ] || echo "WARN: tested on Ubuntu 22.04"
[ "$(nproc)" -ge 4 ] || { echo "Need >=4 CPU"; exit 1; }
AVAIL=$(awk '/MemAvailable/{print int($2/1048576)}' /proc/meminfo); echo "RAM available: ${AVAIL}G"; [ "$AVAIL" -ge 6 ] || { echo "Need >=6G free RAM"; exit 1; }
RESOLVED=$(getent hosts $DOMAIN | awk '{print $1}' | head -1 || true)
[ "$RESOLVED" = "$EXT_IP" ] || { echo "DNS: $DOMAIN → '$RESOLVED' (must be $EXT_IP, CDN proxy OFF)"; exit 1; }
# TCP ports BBB-docker binds on the host (host-network services) + TURN
BUSY=0
for p in 48087 5066 8021 3478; do
  if ss -ltnH "sport = :$p" | grep -q .; then echo "TCP $p busy: $(ss -ltnpH "sport = :$p" | head -1)"; BUSY=1; fi
done
ss -lunH | awk '{print $4}' | grep -oE '[0-9]+$' | awk '$1>=16384 && $1<=32768' | head -3 | grep -q . && { echo "UDP 16384-32768 partly in use"; BUSY=1; }
[ $BUSY = 0 ] && echo "All BBB ports are free." || { echo "Port conflicts — aborting, nothing changed."; exit 1; }
[ "${CHECK_ONLY:-0}" = 1 ] && { echo "CHECK_ONLY: preflight passed."; exit 0; }

log "Docker (only if missing)"
if ! command -v docker >/dev/null; then
  apt-get update && apt-get install -y ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu jammy stable" > /etc/apt/sources.list.d/docker.list
  apt-get update && apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
# Keep Docker from touching host iptables for published ports beyond what we need; log size limits
mkdir -p /etc/docker
[ -f /etc/docker/daemon.json ] || echo '{"log-driver":"json-file","log-opts":{"max-size":"20m","max-file":"3"}}' > /etc/docker/daemon.json
systemctl enable --now docker

log "bigbluebutton/docker $TAG"
[ -d $DIR/.git ] || git clone --recurse-submodules --branch $TAG --depth 1 https://github.com/bigbluebutton/docker.git $DIR
cd $DIR
if [ ! -f .env ]; then
  cp sample.env .env
  setenv(){ grep -q "^#\?\s*$1=" .env && sed -i -E "s|^#?\s*$1=.*|$1=$2|" .env || echo "$1=$2" >> .env; }
  unsetenv(){ sed -i -E "s|^($1=.*)|#\1|" .env; }
  setenv DOMAIN $DOMAIN
  setenv EXTERNAL_IPv4 $EXT_IP
  setenv SHARED_SECRET "$(openssl rand -hex 32)"
  setenv ETHERPAD_API_KEY "$(openssl rand -hex 24)"
  setenv RAILS_SECRET "$(openssl rand -hex 64)"
  setenv POSTGRESQL_SECRET "$(openssl rand -hex 24)"
  setenv FSESL_PASSWORD "$(openssl rand -hex 16)"
  setenv TURN_SECRET "$(openssl rand -hex 24)"
  setenv ENABLE_RECORDING true
  setenv ENABLE_LEARNING_DASHBOARD true
  setenv WELCOME_MESSAGE '"به کلاس آنلاین پارامیس خوش آمدید"'
  setenv WELCOME_FOOTER '"Paramis LMS"'
  setenv DEFAULT_LOCALE fa
  setenv STUN_IP $EXT_IP
  unsetenv ENABLE_HTTPS_PROXY
  unsetenv ENABLE_GREENLIGHT
  unsetenv ENABLE_WEBHOOKS
  unsetenv ENABLE_COLLABORA
  setenv ENABLE_COTURN true
  chmod 600 .env
fi
./scripts/generate-compose
docker compose pull
docker compose up -d
for i in $(seq 1 60); do curl -fsS http://127.0.0.1:48087/bigbluebutton/api 2>/dev/null | grep -q SUCCESS && break; sleep 5; done
curl -fsS http://127.0.0.1:48087/bigbluebutton/api | grep -q SUCCESS && echo "BBB API up on 127.0.0.1:48087" || { echo "BBB not answering — docker compose logs --tail=100"; exit 1; }

log "Firewall (only media + TURN)"
ufw allow 16384:32768/udp comment 'BBB WebRTC media'
ufw allow 3478 comment 'BBB TURN'
ufw allow 32769:65535/udp comment 'BBB TURN relay'

log "Host nginx site for $DOMAIN (Let's Encrypt, this domain only)"
mkdir -p /var/www/html/.well-known/acme-challenge
cat > $SITE <<NGX
server {
  listen 80; listen [::]:80;
  server_name $DOMAIN;
  location ^~ /.well-known/acme-challenge/ { root /var/www/html; }
  location / { return 301 https://\$host\$request_uri; }
}
NGX
ln -sfn $SITE /etc/nginx/sites-enabled/bbb-meet.conf
nginx -t && systemctl reload nginx
[ -f /etc/letsencrypt/live/$DOMAIN/fullchain.pem ] || certbot certonly --webroot -w /var/www/html -d $DOMAIN --non-interactive --agree-tos -m admin@paramistech.ir
cat >> $SITE <<NGX
map \$http_upgrade \$bbb_conn_upgrade { default upgrade; '' close; }
server {
  listen 443 ssl http2; listen [::]:443 ssl http2;
  server_name $DOMAIN;
  ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  access_log /var/log/sites/bbb-meet.access.log;
  error_log /var/log/sites/bbb-meet.error.log;
  client_max_body_size 100m;
  location / {
    proxy_pass http://127.0.0.1:48087;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection \$bbb_conn_upgrade;
    proxy_read_timeout 6h;
    proxy_buffering off;
  }
}
NGX
if nginx -t; then systemctl reload nginx; else rm -f /etc/nginx/sites-enabled/bbb-meet.conf; nginx -t && systemctl reload nginx; echo "nginx test failed — BBB site disabled"; exit 1; fi
mkdir -p /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nnginx -t && systemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh; chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

log "Link to Paramis LMS"
SECRET=$(grep ^SHARED_SECRET= .env | cut -d= -f2)
if [ -f $LMS_ENV ]; then
  sed -i "s|^BBB_SERVER_URL=.*|BBB_SERVER_URL=https://$DOMAIN/bigbluebutton|; s|^BBB_SHARED_SECRET=.*|BBB_SHARED_SECRET=$SECRET|; s|^BBB_CHECKSUM_ALGORITHM=.*|BBB_CHECKSUM_ALGORITHM=sha256|" $LMS_ENV
  systemctl restart site-paramis-lms && echo "LMS now uses BBB at https://$DOMAIN"
else
  echo "Set in LMS env: BBB_SERVER_URL=https://$DOMAIN/bigbluebutton  BBB_SHARED_SECRET=$SECRET"
fi
curl -fsS https://$DOMAIN/bigbluebutton/api | grep -q SUCCESS && echo "✔ https://$DOMAIN/bigbluebutton/api OK"
echo "Done. Uninstall: cd $DIR && docker compose down -v; rm /etc/nginx/sites-enabled/bbb-meet.conf; systemctl reload nginx"
