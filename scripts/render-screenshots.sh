#!/usr/bin/env bash
# Regenerates the generated screenshots in screenshots/app/ with headless Chrome:
#   - the dashboard connect screen
#   - a sample invoice rendered from templates/invoice_template.html
# (Workflow screenshots in screenshots/workflows/ are real n8n canvas screenshots, taken manually.)
# Usage (Git Bash / Linux / macOS):  CHROME=/path/to/chrome bash scripts/render-screenshots.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME=${CHROME:-"/c/Program Files/Google/Chrome/Application/chrome.exe"}
TMP=$(mktemp -d)
winpath() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
fileurl() { if command -v cygpath >/dev/null; then echo "file:///$(cygpath -m "$1")"; else echo "file://$1"; fi; }
shot() { # <html> <png> <w> <h>
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1.5 \
    --window-size="$3,$4" --screenshot="$(winpath "$PWD/$2")" "$(fileurl "$1")" >/dev/null 2>&1
  echo "$2"
}
mkdir -p screenshots/app
shot "$PWD/dashboard.html" screenshots/app/dashboard_connect.png 1280 800
node scripts/render-invoice-sample.cjs templates/invoice_template.html "$TMP/invoice.html" >/dev/null
shot "$TMP/invoice.html" screenshots/app/invoice_sample.png 900 440
rm -rf "$TMP"
