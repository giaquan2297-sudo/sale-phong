#!/usr/bin/env bash
PLIST_FILE="$HOME/Library/LaunchAgents/com.saletro.clipboard.plist"
UID_NUM="$(id -u)"

if [ -f "$PLIST_FILE" ]; then
    launchctl bootout "gui/$UID_NUM/com.saletro.clipboard" 2>/dev/null || launchctl unload "$PLIST_FILE" 2>/dev/null || true
    rm -f "$PLIST_FILE"
    echo "✅ Đã tắt và gỡ tiện ích Mac Clipboard!"
else
    echo "Tiện ích Mac Clipboard chưa được cài đặt."
fi
