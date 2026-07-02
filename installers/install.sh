#!/bin/sh
# Open Links As… helper installer for macOS.
#
#   Install:   curl -fsSL https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.sh | sh
#   Uninstall: curl -fsSL https://raw.githubusercontent.com/rsmith4321/open-links-as/main/installers/install.sh | sh -s -- --uninstall
#
# Installs a small helper binary plus a Chrome "native messaging host"
# manifest. The helper only runs when the extension asks it to open a link.
set -eu

REPO="rsmith4321/open-links-as"
EXT_ID="aoeenbjdbcdkedapimfapfefnooagjbf"
HOST_NAME="com.rsmith4321.open_links_as"
APP_DIR="$HOME/Library/Application Support/OpenLinksAs"
BIN="$APP_DIR/open-links-as-host"
CHROME_HOSTS_DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"

if [ "${1:-}" = "--uninstall" ]; then
  rm -f "$CHROME_HOSTS_DIR/$HOST_NAME.json"
  rm -rf "$APP_DIR"
  echo "Open Links As… helper removed."
  exit 0
fi

mkdir -p "$APP_DIR" "$CHROME_HOSTS_DIR"

if [ "${1:-}" = "--local" ] && [ -n "${2:-}" ]; then
  cp "$2" "$BIN"
else
  echo "Downloading helper..."
  # Download to a temp name then rename, so an interrupted transfer can't
  # leave a truncated binary behind the registered manifest.
  curl -fsSL -o "$BIN.tmp" \
    "https://github.com/$REPO/releases/latest/download/open-links-as-host-macos"
  mv "$BIN.tmp" "$BIN"
fi
chmod +x "$BIN"

cat > "$CHROME_HOSTS_DIR/$HOST_NAME.json" <<EOF
{
  "name": "$HOST_NAME",
  "description": "Opens links in a different Chrome profile for the Open Links As extension",
  "path": "$BIN",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXT_ID/"]
}
EOF

echo "Open Links As… helper installed."
echo "If Chrome is running, quit and reopen it, then pick your target profile in the extension's Options page."
