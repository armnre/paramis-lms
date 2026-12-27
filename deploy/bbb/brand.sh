#!/usr/bin/env bash
# Paramis look & defaults for BigBlueButton 3.0 (idempotent; backups taken before every change).
# Usage (as root on the BBB server): sudo bash brand.sh [domain]
#   domain defaults to meet.paramistech.ir (used for the WebRTC-SFU ws URL, pads URL and help link).
# Notes:
#  - Does NOT touch securitySalt, allowRequestsWithoutSession, supportedChecksumAlgorithms or apply-config.sh
#    (the stock apply-config.sh keeps enableUFWRules, so firewall rules survive restarts/upgrades).
#  - Only writes keys that exist in BBB 3.0's html5 settings schema (validated against settings.yml before restart).
set -euo pipefail
DOMAIN="${1:-meet.paramistech.ir}"
PROPS=/etc/bigbluebutton/bbb-web.properties
SETTINGS=/etc/bigbluebutton/bbb-html5.yml
APPLY=/etc/bigbluebutton/bbb-conf/apply-config.sh

[ -f "$PROPS" ] || { echo "ERROR: $PROPS not found — is BigBlueButton 3.0 installed?"; exit 1; }

BK=/root/backups/bbb-brand-$(date +%Y%m%d%H%M%S)
mkdir -p "$BK"; chmod 700 "$BK"
cp -a "$PROPS" /etc/bigbluebutton/bbb-html5.yml "$APPLY" "$BK"/ 2>/dev/null || cp -a "$PROPS" "$BK"/
echo "backup: $BK"

SALT_BEFORE=$(grep '^securitySalt=' "$PROPS" | sha256sum | cut -d' ' -f1)

python3 - <<'PY'
import re
PROPS = "/etc/bigbluebutton/bbb-web.properties"

def esc(s):
    # bbb-web.properties is loaded as ISO-8859-1; Persian text must be \uXXXX escaped (ASCII-only file).
    return ''.join(c if (0x20 <= ord(c) < 0x7f and c != '\\') else '\\u%04x' % ord(c) for c in s)

welcome = 'به کلاس آنلاین <b>پارامیس LMS</b> خوش آمدید. برای صحبت، میکروفون خود را از نوار پایین روشن کنید.'
footer = 'پارامیس LMS'
updates = {
    'defaultWelcomeMessage': esc(welcome),
    'defaultWelcomeMessageFooter': esc(footer),
    'defaultGuestPolicy': 'ALWAYS_ACCEPT',
    'muteOnStart': 'true',
    'defaultMeetingLayout': 'SMART_LAYOUT',
    'defaultMaxUsers': '0',
}
lines = open(PROPS, encoding='utf-8').read().splitlines()
out, seen = [], set()
for ln in lines:
    m = re.match(r'^([^=:#!\s][^=:]*)[=:](.*)$', ln)
    if m and m.group(1).strip() in updates:
        k = m.group(1).strip()
        if k not in seen:
            out.append(f"{k}={updates[k]}")
            seen.add(k)
    else:
        out.append(ln)
for k, v in updates.items():
    if k not in seen:
        out.append(f"{k}={v}")
with open(PROPS, 'w', encoding='ascii') as f:
    f.write('\n'.join(out) + '\n')
print("props updated:", sorted(updates))
PY

grep -q '^enableUFWRules' "$APPLY" && echo "apply-config.sh intact (enableUFWRules present)"

cat > "$SETTINGS" <<YML
public:
  app:
    clientTitle: "پارامیس LMS | کلاس آنلاین"
    copyright: "©2026 پارامیس LMS"
    askForConfirmationOnLeave: true
    mobileFontSize: 16px
    desktopFontSize: 14px
    helpLink: https://lms.paramistech.ir/
    defaultSettings:
      application:
        overrideLocale: fa
        darkTheme: true
  kurento:
    wsUrl: wss://${DOMAIN}/bbb-webrtc-sfu
  pads:
    url: https://${DOMAIN}/pad
  layout:
    showParticipantsOnLogin: false
YML

yq e '.' "$SETTINGS" >/dev/null

python3 - <<'PY'
import yaml
def keys(obj, prefix=""):
    out = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = f"{prefix}.{k}" if prefix else k
            out.add(p)
            if isinstance(v, dict):
                out |= keys(v, p)
    return out
d = yaml.safe_load(open("/usr/share/bigbluebutton/html5-client/private/config/settings.yml"))
o = yaml.safe_load(open("/etc/bigbluebutton/bbb-html5.yml"))
dk, ok = keys(d), keys(o)
unknown = sorted(k for k in ok if k not in dk)
print("override key paths:", len(ok), "unknown:", unknown)
assert not unknown, unknown
PY

if command -v bbb-conf >/dev/null 2>&1; then
  bbb-conf --restart
  sleep 10
  SALT_AFTER=$(grep '^securitySalt=' "$PROPS" | sha256sum | cut -d' ' -f1)
  if [ "$SALT_BEFORE" = "$SALT_AFTER" ]; then echo "salt unchanged: OK"; else echo "ERROR: securitySalt changed"; exit 1; fi
  bbb-conf --check | tail -20 || true
  bbb-conf --status || true
fi
echo "Paramis branding applied (domain: ${DOMAIN})."
