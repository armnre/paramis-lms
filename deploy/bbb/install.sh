#!/usr/bin/env bash
# NOTE: for a DEDICATED BBB server only. On the shared Paramis server use deploy/bbb-docker/install-bbb-docker.sh
# Paramis × BigBlueButton 3.0 — one-shot server setup.
# Usage (as root on a clean Ubuntu 22.04 server with a domain pointed at it):
#   sudo bash install.sh bbb.example.com admin@example.com
set -euo pipefail
DOMAIN="${1:?domain required, e.g. bbb.example.com}"
EMAIL="${2:?email required for Lets Encrypt}"

echo "==> Pre-flight checks"
. /etc/os-release
[ "$VERSION_ID" = "22.04" ] || { echo "Ubuntu 22.04 is required (found $VERSION_ID)"; exit 1; }
[ "$(uname -m)" = "x86_64" ] || { echo "64-bit x86 server required"; exit 1; }
MEM_GB=$(awk '/MemTotal/{printf "%d", $2/1024/1024}' /proc/meminfo)
CPUS=$(nproc)
[ "$MEM_GB" -ge 7 ] || echo "WARNING: ${MEM_GB}GB RAM — 8GB minimum, 16GB recommended"
[ "$CPUS" -ge 4 ] || echo "WARNING: ${CPUS} CPU cores — 4 minimum, 8 recommended"
ss -ltn | grep -qE ':(80|443)\s' && { echo "Ports 80/443 are in use — BBB needs a clean server"; exit 1; } || true

echo "==> Locale (UTF-8) and updates"
apt-get update -y && apt-get install -y language-pack-en curl ufw
update-locale LANG=en_US.UTF-8
apt-get dist-upgrade -y

echo "==> Firewall: SSH, HTTP/HTTPS and WebRTC media (UDP 16384-32768)"
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 16384:32768/udp
ufw --force enable

echo "==> Installing BigBlueButton 3.0 with Let's Encrypt SSL"
wget -qO- https://raw.githubusercontent.com/bigbluebutton/bbb-install/v3.0.x-release/bbb-install.sh \
  | bash -s -- -v jammy-300 -s "$DOMAIN" -e "$EMAIL" -w

echo "==> Applying Paramis branding & defaults"
bash "$(dirname "$0")/brand.sh" || true

echo "==> Health check"
bbb-conf --check || true

SECRET=$(bbb-conf --secret | awk '/Secret:/{print $2}')
cat <<MSG

✅ Done. Put these in the Paramis server environment:
BBB_SERVER_URL=https://$DOMAIN/bigbluebutton
BBB_SHARED_SECRET=$SECRET
BBB_CHECKSUM_ALGORITHM=sha256
MSG
