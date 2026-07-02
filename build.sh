#!/bin/bash
# Build everything into dist/: helper binaries for all platforms and the
# Chrome Web Store upload zip.
set -euo pipefail
cd "$(dirname "$0")"
export PATH=/opt/homebrew/bin:$PATH

mkdir -p dist

echo "== helper binaries =="
(cd host &&
  GOOS=darwin GOARCH=arm64 go build -ldflags="-s -w" -o ../dist/host-darwin-arm64 . &&
  GOOS=darwin GOARCH=amd64 go build -ldflags="-s -w" -o ../dist/host-darwin-amd64 . &&
  lipo -create ../dist/host-darwin-arm64 ../dist/host-darwin-amd64 -output ../dist/open-links-as-host-macos &&
  rm ../dist/host-darwin-arm64 ../dist/host-darwin-amd64 &&
  GOOS=windows GOARCH=amd64 go build -ldflags="-s -w" -o ../dist/open-links-as-host-windows-x64.exe . &&
  GOOS=windows GOARCH=arm64 go build -ldflags="-s -w" -o ../dist/open-links-as-host-windows-arm64.exe .)

echo "== store zip =="
VERSION=$(python3 -c "import json; print(json.load(open('extension/manifest.json'))['version'])")
ZIP="dist/open-links-as-extension-$VERSION.zip"
rm -f "$ZIP"
# CWS FIRST upload: manifest must NOT contain "key"; instead key.pem at the
# zip root preserves our extension ID. Later uploads: no key.pem, no "key".
STAGE=$(mktemp -d)
cp -R extension/. "$STAGE/"
rm -f "$STAGE/icons/icon.svg"
python3 - "$STAGE/manifest.json" <<'EOF'
import json, sys
p = sys.argv[1]
m = json.load(open(p))
m.pop("key", None)
json.dump(m, open(p, "w"), indent=2)
EOF
if [ -f key.pem ]; then
  cp key.pem "$STAGE/key.pem"
else
  echo "WARNING: key.pem not found; upload would get a NEW extension ID" >&2
fi
(cd "$STAGE" && zip -qr - . -x ".*") > "$ZIP"
rm -rf "$STAGE"

echo
ls -la dist/
echo
echo "Store upload: $ZIP"
