#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$DIR/logs"
mkdir -p "$HOME/Library/LaunchAgents"

PLIST_FILE="$HOME/Library/LaunchAgents/com.saletro.clipboard.plist"
NODE_BIN="$(which node 2>/dev/null || echo '/usr/local/bin/node')"
UID_NUM="$(id -u)"

cat <<EOF > "$PLIST_FILE"
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.saletro.clipboard</string>
    <key>ProgramArguments</key>
    <array>
        <string>$NODE_BIN</string>
        <string>$DIR/scripts/mac-clipboard-helper.mjs</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>CLIPBOARD_HELPER_PORT</key>
        <string>4199</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$DIR/logs/clipboard-helper.log</string>
    <key>StandardErrorPath</key>
    <string>$DIR/logs/clipboard-helper.error.log</string>
    <key>WorkingDirectory</key>
    <string>$DIR</string>
</dict>
</plist>
EOF

launchctl bootout "gui/$UID_NUM/com.saletro.clipboard" 2>/dev/null || launchctl unload "$PLIST_FILE" 2>/dev/null || true
launchctl bootstrap "gui/$UID_NUM" "$PLIST_FILE" 2>/dev/null || launchctl load -w "$PLIST_FILE" 2>/dev/null || true

echo "✅ Đã bật tiện ích Mac Clipboard (127.0.0.1:4199 — không chạy web/database cục bộ)"
