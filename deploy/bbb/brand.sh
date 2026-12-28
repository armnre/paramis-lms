#!/usr/bin/env bash
# Paramis look & defaults for BigBlueButton 3.0 (idempotent; backups taken before every change).
# Usage (as root on the BBB server): sudo bash brand.sh [domain]
#   domain defaults to meet.paramistech.ir (used for the WebRTC-SFU ws URL, pads URL, help link and asset URLs).
#
# What it does:
#  - bbb-web.properties: Persian welcome/footer (ASCII \uXXXX escaped), guest policy, mute on start, layout,
#    Paramis default logos (useDefaultLogo/useDefaultDarkLogo + SVG lockups served from /paramis/),
#    pluginManifests (Paramis chat-button plugin).
#  - bbb-html5.yml: RTL client title, dark theme, fa locale, external skin (public.app.customStyleUrl),
#    reactions button + reaction features disabled (public.app.reactionsButton / public.userReaction).
#  - Static branding assets under /var/www/bigbluebutton-default/assets:
#      paramis/branding.css, paramis/logo.svg, paramis/darklogo.svg, paramis/fonts/*.woff2 (Vazirmatn, OFL),
#      favicon.ico, a branded Persian landing page (index.html) and
#      plugins/paramis-chat-button/{manifest.json,ParamisChatButton.js} (BBB 3 actions-bar plugin).
#  - Persian locale overrides: fills keys missing from BBB's fa_IR.json (e.g. app.toast.raisedHandNext.label)
#    from locales/fa_IR_overrides.json, preserving existing translations and regenerating fa_IR.json.gz.
#
# Notes:
#  - Does NOT touch securitySalt, allowRequestsWithoutSession, supportedChecksumAlgorithms or apply-config.sh
#    (the stock apply-config.sh keeps enableUFWRules, so firewall rules survive restarts/upgrades).
#  - Only writes keys that exist in BBB 3.0's html5 settings schema (validated against settings.yml before restart).
#  - Restart is skipped when meetings are running (pass FORCE_RESTART=1 to override).
set -euo pipefail
DOMAIN="${1:-meet.paramistech.ir}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$HERE/assets"
PROPS=/etc/bigbluebutton/bbb-web.properties
SETTINGS=/etc/bigbluebutton/bbb-html5.yml
APPLY=/etc/bigbluebutton/bbb-conf/apply-config.sh
ASSETS=/var/www/bigbluebutton-default/assets

[ -f "$PROPS" ] || { echo "ERROR: $PROPS not found — is BigBlueButton 3.0 installed?"; exit 1; }
for f in branding.css logo.svg darklogo.svg landing.html favicon.ico \
  fonts/vazirmatn-arabic-wght-normal.woff2 fonts/vazirmatn-latin-ext-wght-normal.woff2 fonts/vazirmatn-latin-wght-normal.woff2; do
  [ -f "$SRC/$f" ] || { echo "ERROR: missing asset $SRC/$f"; exit 1; }
done
for f in "$HERE/plugin/manifest.json" "$HERE/plugin/ParamisChatButton.js" "$HERE/locales/fa_IR_overrides.json" \
  /usr/share/bigbluebutton/html5-client/locales/fa_IR.json; do
  [ -f "$f" ] || { echo "ERROR: missing file $f"; exit 1; }
done

BK=/root/backups/bbb-brand-$(date +%Y%m%d%H%M%S)
mkdir -p "$BK/assets" "$BK/assets/images"; chmod 700 "$BK"
cp -a "$PROPS" /etc/bigbluebutton/bbb-html5.yml "$APPLY" "$BK"/ 2>/dev/null || cp -a "$PROPS" "$BK"/
cp -a "$ASSETS/index.html" "$BK/assets/" 2>/dev/null || true
cp -a "$ASSETS/favicon.ico" "$BK/assets/" 2>/dev/null || true
cp -a "$ASSETS/images/logo.png" "$BK/assets/images/" 2>/dev/null || true
echo "backup: $BK"

# ---------------------------------------------------------------------------
# 1. Static branding assets (Paramis skin, logos, fonts, favicon, landing, plugin)
# ---------------------------------------------------------------------------
install -d -m 755 "$ASSETS/paramis" "$ASSETS/paramis/fonts"
install -m 644 "$SRC/branding.css" "$ASSETS/paramis/branding.css"
install -m 644 "$SRC/logo.svg" "$ASSETS/paramis/logo.svg"
install -m 644 "$SRC/darklogo.svg" "$ASSETS/paramis/darklogo.svg"
install -m 644 "$SRC"/fonts/*.woff2 "$ASSETS/paramis/fonts/"
install -m 644 "$SRC/favicon.ico" "$ASSETS/favicon.ico"
install -m 644 "$SRC/landing.html" "$ASSETS/index.html"
chown -R root:root "$ASSETS/paramis" "$ASSETS/favicon.ico" "$ASSETS/index.html"
# BBB 3 plugin (chat button in the actions bar) — served under /plugins/ with CORS headers.
install -d -m 755 "$ASSETS/plugins/paramis-chat-button"
sed "s|%%DOMAIN%%|${DOMAIN}|g" "$HERE/plugin/manifest.json" > "$ASSETS/plugins/paramis-chat-button/manifest.json"
install -m 644 "$HERE/plugin/ParamisChatButton.js" "$ASSETS/plugins/paramis-chat-button/ParamisChatButton.js"
chmod 644 "$ASSETS/plugins/paramis-chat-button/manifest.json"
chown -R root:root "$ASSETS/plugins/paramis-chat-button"
echo "assets installed under $ASSETS/paramis and $ASSETS/plugins/paramis-chat-button (+ favicon.ico, index.html)"

# ---------------------------------------------------------------------------
# 1b. Persian locale overrides (fill keys missing from BBB's fa_IR.json)
# ---------------------------------------------------------------------------
mkdir -p "$BK/locales"
cp -a /usr/share/bigbluebutton/html5-client/locales/fa_IR.json "$BK/locales/" 2>/dev/null || true
cp -a /usr/share/bigbluebutton/html5-client/locales/fa_IR.json.gz "$BK/locales/" 2>/dev/null || true
OVR="$HERE/locales/fa_IR_overrides.json" python3 - <<'PY'
import gzip, json, os
locdir = "/usr/share/bigbluebutton/html5-client/locales"
fa_path = os.path.join(locdir, "fa_IR.json")
overrides = json.load(open(os.environ["OVR"], encoding="utf-8"))
with open(fa_path, encoding="utf-8") as f:
    fa = json.load(f)
added = [k for k in overrides if k not in fa]
for k in added:
    fa[k] = overrides[k]
if added:
    raw = (json.dumps(fa, ensure_ascii=False, indent=4) + "\n").encode("utf-8")
    with open(fa_path, "wb") as f:
        f.write(raw)
    with gzip.GzipFile(fa_path + ".gz", "wb", compresslevel=9, mtime=0) as g:
        g.write(raw)
    # sanity: the file we just wrote must parse and carry every override key
    check = json.load(open(fa_path, encoding="utf-8"))
    assert all(k in check for k in overrides), "locale override verification failed"
    assert json.loads(gzip.open(fa_path + ".gz", "rt", encoding="utf-8").read()) == check
print(f"fa_IR.json: +{len(added)} Persian keys added (total {len(fa)})")
PY

# ---------------------------------------------------------------------------
# 2. bbb-web.properties (salt untouched, file stays ASCII + root:bigbluebutton 0640)
# ---------------------------------------------------------------------------
SALT_BEFORE=$(grep '^securitySalt=' "$PROPS" | sha256sum | cut -d' ' -f1)
DOMAIN="$DOMAIN" python3 - <<'PY'
import os, re
PROPS = "/etc/bigbluebutton/bbb-web.properties"
DOMAIN = os.environ["DOMAIN"]

def esc(s):
    # bbb-web.properties is loaded as ISO-8859-1; Persian text must be \uXXXX escaped (ASCII-only file).
    return ''.join(c if (0x20 <= ord(c) < 0x7f and c != '\\') else '\\u%04x' % ord(c) for c in s)

welcome = 'به کلاس آنلاین <b>پارامیس LMS</b> خوش آمدید.<br/>برای صحبت، میکروفون را از نوار پایین روشن کنید؛ برای پرسش، دست خود را بالا ببرید و برای گفت‌وگو، دکمه‌ی «گفتگو» را بزنید.'
footer = 'پارامیس LMS'
updates = {
    'defaultWelcomeMessage': esc(welcome),
    'defaultWelcomeMessageFooter': esc(footer),
    'defaultGuestPolicy': 'ALWAYS_ACCEPT',
    'muteOnStart': 'true',
    'defaultMeetingLayout': 'SMART_LAYOUT',
    'defaultMaxUsers': '0',
    'useDefaultLogo': 'true',
    'defaultLogoURL': f'https://{DOMAIN}/paramis/logo.svg',
    'useDefaultDarkLogo': 'true',
    'defaultDarkLogoURL': f'https://{DOMAIN}/paramis/darklogo.svg',
    'pluginManifests': '[{"url":"https://%s/plugins/paramis-chat-button/manifest.json"}]' % DOMAIN,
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
chown root:bigbluebutton "$PROPS" && chmod 640 "$PROPS"

grep -q '^enableUFWRules' "$APPLY" && echo "apply-config.sh intact (enableUFWRules present)"

# ---------------------------------------------------------------------------
# 3. bbb-html5.yml (client settings override)
# ---------------------------------------------------------------------------
cat > "$SETTINGS" <<YML
public:
  app:
    clientTitle: "پارامیس LMS"
    copyright: "©2026 پارامیس LMS"
    askForConfirmationOnLeave: true
    mobileFontSize: 16px
    desktopFontSize: 14px
    helpLink: https://lms.paramistech.ir/
    customStyleUrl: https://${DOMAIN}/paramis/branding.css
    reactionsButton:
      enabled: false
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
  userReaction:
    enabled: false
YML
chown root:root "$SETTINGS" && chmod 644 "$SETTINGS"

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

# ---------------------------------------------------------------------------
# 4. Public asset checks (before restart, they are static files served by nginx)
# ---------------------------------------------------------------------------
for p in paramis/branding.css paramis/logo.svg paramis/darklogo.svg paramis/fonts/vazirmatn-arabic-wght-normal.woff2 index.html favicon.ico plugins/paramis-chat-button/manifest.json plugins/paramis-chat-button/ParamisChatButton.js; do
  code=$(curl -sS -o /dev/null -w '%{http_code}' "https://${DOMAIN}/${p}" || echo 000)
  echo "GET /${p} -> ${code}"
done
curl -sS "https://${DOMAIN}/html5client/locales/fa_IR.json" | python3 -c 'import json,sys; d=json.load(sys.stdin); k="app.toast.raisedHandNext.label"; print("locale fa_IR raisedHandNext:", d.get(k, "MISSING"))' || echo "locale check failed"

# ---------------------------------------------------------------------------
# 5. Restart services (only when no meeting is running, unless forced)
# ---------------------------------------------------------------------------
RUNNING=$(python3 - <<'PY' || echo ERR
import hashlib, re, urllib.parse, urllib.request
props = {}
for ln in open("/etc/bigbluebutton/bbb-web.properties", encoding="utf-8"):
    ln = ln.strip()
    if ln and not ln.startswith("#") and "=" in ln:
        k, v = ln.split("=", 1)
        props[k.strip()] = v.strip()
base = props["bigbluebutton.web.serverURL"].rstrip("/") + "/bigbluebutton/api"
call = "getMeetings"
chk = hashlib.sha256((call + props["securitySalt"]).encode()).hexdigest()
try:
    xml = urllib.request.urlopen(f"{base}/{call}?checksum={chk}", timeout=15).read().decode("utf-8", "replace")
    print(len(re.findall(r"<meeting>", xml)))
except Exception:
    print("ERR")
PY
)
if command -v bbb-conf >/dev/null 2>&1; then
  if { [ "$RUNNING" != "0" ] || [ "$RUNNING" = "ERR" ]; } && [ "${FORCE_RESTART:-0}" != "1" ]; then
    echo "WARNING: active meetings detected (${RUNNING}) or state unknown — skipping restart. Re-run with FORCE_RESTART=1 during a maintenance window."
  else
    bbb-conf --restart
    sleep 10
    SALT_AFTER=$(grep '^securitySalt=' "$PROPS" | sha256sum | cut -d' ' -f1)
    if [ "$SALT_BEFORE" = "$SALT_AFTER" ]; then echo "salt unchanged: OK"; else echo "ERROR: securitySalt changed"; exit 1; fi
    bbb-conf --check | tail -20 || true
    bbb-conf --status || true
  fi
fi
echo "Paramis branding applied (domain: ${DOMAIN}). Backup: ${BK}"
