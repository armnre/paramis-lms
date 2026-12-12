#!/usr/bin/env bash
# Paramis look & defaults for BigBlueButton 3.0 (safe to re-run; survives upgrades via apply-config.sh).
set -euo pipefail
PROPS=/etc/bigbluebutton/bbb-web.properties
SETTINGS=/etc/bigbluebutton/bbb-html5.yml
touch "$PROPS" "$SETTINGS"

setprop() { grep -q "^$1=" "$PROPS" && sed -i "s|^$1=.*|$1=$2|" "$PROPS" || echo "$1=$2" >> "$PROPS"; }
setprop defaultWelcomeMessage "به کلاس آنلاین پارامیس خوش آمدید"
setprop defaultWelcomeMessageFooter "Paramis LMS"
setprop defaultGuestPolicy ALWAYS_ACCEPT
setprop muteOnStart true
setprop defaultMeetingLayout SMART_LAYOUT
setprop allowRequestsWithoutSession true
setprop supportedChecksumAlgorithms "sha256,sha384,sha512,sha1"
setprop defaultMaxUsers 0

cat > "$SETTINGS" <<'YML'
public:
  app:
    appName: Paramis Classroom
    copyright: "©2026 Paramis LMS"
    helpLink: https://paramis.ir/help
    defaultSettings:
      application:
        locale: fa
        darkTheme: false
  kurento:
    cameraProfiles:
      - id: low
        name: Low quality
        default: true
        bitrate: 100
  layout:
    showParticipantsOnLogin: false
YML

mkdir -p /etc/bigbluebutton/bbb-conf
cat > /etc/bigbluebutton/bbb-conf/apply-config.sh <<'APPLY'
#!/bin/bash
# Re-applied automatically by bbb-conf after every upgrade/restart.
true
APPLY
chmod +x /etc/bigbluebutton/bbb-conf/apply-config.sh
bbb-conf --restart
echo "Paramis branding applied."
