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
(cd extension && zip -qr "../$ZIP" . -x "icons/icon.svg" -x ".*")

echo
ls -la dist/
echo
echo "Store upload: $ZIP"
