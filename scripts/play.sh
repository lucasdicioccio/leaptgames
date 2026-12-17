#!/bin/bash
# Open the bubble game in a browser.
set -euo pipefail
game=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/bubble-game/index.html

systemctl is-active --quiet leapd ||
  echo "The Leap Motion service is not running: run scripts/install-driver.sh first. The mouse still works." >&2

for browser in google-chrome chromium chromium-browser firefox xdg-open; do
  if command -v "$browser" >/dev/null; then
    setsid "$browser" "$game" >/dev/null 2>&1 &
    exit
  fi
done
echo "No browser found. Open this file in one: $game" >&2
exit 1
