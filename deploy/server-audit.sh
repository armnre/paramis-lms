#!/usr/bin/env bash
# Paramis LMS — read-only server audit. Changes NOTHING on the server.
# Usage: sudo bash server-audit.sh > audit.txt 2>&1
set +e
s(){ echo; echo "===== $* ====="; }
s OS;            lsb_release -a 2>/dev/null; uname -a; cat /etc/os-release | head -4
s RESOURCES;     nproc; free -h; df -hT -x tmpfs -x devtmpfs; uptime
s NETWORK;       hostname -I; curl -s -4 --max-time 5 ifconfig.me; echo
s DNS_DOMAIN;    getent hosts lms.paramistech.ir; dig +short lms.paramistech.ir 2>/dev/null
s LISTEN_PORTS;  ss -tulpn
s FIREWALL;      ufw status verbose 2>/dev/null; iptables -S 2>/dev/null | head -40
s NGINX;         nginx -v 2>&1; systemctl is-active nginx; ls -la /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null
s NGINX_SERVER_NAMES; grep -RhoE "server_name[^;]+;|listen[^;]+;" /etc/nginx 2>/dev/null | sort | uniq -c
s APACHE_CADDY_TRAEFIK; systemctl is-active apache2 caddy traefik 2>/dev/null; which caddy traefik apache2 2>/dev/null
s CERTBOT;       certbot --version 2>&1; certbot certificates 2>/dev/null | grep -E "Certificate Name|Domains|Expiry"
s NODE;          which node npm pm2; node -v; npm -v; pm2 -v 2>/dev/null; pm2 ls 2>/dev/null; ls ~/.nvm 2>/dev/null
s DOCKER;        docker -v 2>&1; docker compose version 2>&1; docker ps --format '{{.Names}}\t{{.Image}}\t{{.Ports}}' 2>/dev/null; docker network ls 2>/dev/null
s POSTGRES;      psql --version 2>&1; systemctl is-active postgresql 2>/dev/null; ls /etc/postgresql 2>/dev/null
s REDIS;         redis-server --version 2>&1; systemctl is-active redis-server 2>/dev/null
s BBB;           bbb-conf --version 2>/dev/null; bbb-conf --secret 2>/dev/null | grep -E "URL" ; dpkg -l | grep -E "bbb-|bigbluebutton" | awk '{print $2,$3}' | head -20
s SYSTEMD_SERVICES; systemctl list-units --type=service --state=running --no-pager | head -80
s USERS_DIRS;    ls -la /var/www /opt /srv /home 2>/dev/null
s CRON;          crontab -l 2>/dev/null; ls /etc/cron.d
echo; echo "===== DONE ====="
