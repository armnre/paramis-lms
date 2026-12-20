#!/usr/bin/env bash
# Paramis look & defaults for BigBlueButton 3.0 (safe to re-run; survives upgrades via apply-config.sh).
set -euo pipefail
PROPS=/etc/bigbluebutton/bbb-web.properties
SETTINGS=/etc/bigbluebutton/bbb-html5.yml
touch "$PROPS" "$SETTINGS"

setprop() { grep -q "^$1=" "$PROPS" && sed -i "s|^$1=.*|$1=$2|" "$PROPS" || echo "$1=$2" >> "$PROPS"; }
setprop defaultWelcomeMessage "به کلاس آنلاین <b>پارامیس LMS</b> خوش آمدید. برای صحبت، میکروفون خود را از نوار پایین روشن کنید."
setprop defaultWelcomeMessageFooter "پارامیس LMS"
setprop defaultGuestPolicy ALWAYS_ACCEPT
setprop muteOnStart true
setprop defaultMeetingLayout SMART_LAYOUT
setprop allowRequestsWithoutSession true
setprop supportedChecksumAlgorithms "sha256,sha384,sha512,sha1"
setprop defaultMaxUsers 0

cat > "$SETTINGS" <<'YML'
public:
  app:
    appName: "پارامیس LMS"
    copyright: "©2026 پارامیس LMS"
    clientTitle: "پارامیس LMS | کلاس آنلاین"
    askForFeedbackOnLogout: false
    askForConfirmationOnLeave: true
    mobileFontSize: 16px
    desktopFontSize: 14px
    helpLink: https://paramis.ir/help
    defaultSettings:
      application:
        locale: fa
        darkTheme: true
        fallbackLocale: fa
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
