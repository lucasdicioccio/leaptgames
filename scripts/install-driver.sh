#!/bin/bash
# Download the Leap Motion 2.3.1 driver from Ultraleap, patch it for Ubuntu 24.04, install it.
# Usage: install-driver.sh [--build-only]
set -euo pipefail

URL=https://s3.eu-west-1.amazonaws.com/downloads.ultraleap.com/software/tracking-software/2.3.1/tracking-software-linux-2.3.1.tar.gz
SHA256=f686766fef7144e137e85114db73539a6cc2c5c0bdad2379352041fc54f04391
DEB_PATH='LeapDeveloperKit_2.3.1+31549_linux/Leap-2.3.1+31549-x64.deb'

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
build=$(dirname "$here")/build
archive=$build/tracking-software-linux-2.3.1.tar.gz
patched=$build/leap-2.3.1-patched.deb

case "${1:-}" in
  ''|--build-only) ;;
  *) echo "Usage: $0 [--build-only]" >&2; exit 2 ;;
esac
if [ "$(id -u)" = 0 ]; then
  echo "Run this as your normal user; it asks for sudo when needed." >&2; exit 1
fi
if [ "$(dpkg --print-architecture)" != amd64 ]; then
  echo "This driver only supports 64-bit Intel/AMD machines." >&2; exit 1
fi

verify() { echo "$SHA256  $1" | sha256sum --check --status; }

mkdir -p "$build"
if [ -f "$archive" ] && verify "$archive"; then
  echo "Using the archive already in build/"
else
  echo "Downloading the driver from Ultraleap (194 MB)..."
  if command -v curl >/dev/null; then curl -fL --progress-bar -o "$archive.part" "$URL"
  else wget -O "$archive.part" "$URL"; fi
  verify "$archive.part" || { echo "Checksum mismatch: not installing $archive.part" >&2; exit 1; }
  mv "$archive.part" "$archive"
fi

echo "Patching the package..."
work=$(mktemp -d "$build/work.XXXXXX")
trap 'rm -rf "$work"' EXIT
tar -xzf "$archive" -C "$work" "$DEB_PATH"
dpkg-deb -R "$work/$DEB_PATH" "$work/pkg"
# Ubuntu 24.04 dropped libgl1-mesa-glx; libgl1 replaces it.
sed -i -E 's/libgl1-mesa-glx \(>= 7\.7\.1\)( \| libgl1-mesa-glx-lts-[a-z]+ \(>= 7\.7\.1\))*/libgl1/' "$work/pkg/DEBIAN/control"
grep -q '^Depends:.* libgl1,' "$work/pkg/DEBIAN/control" || { echo "Could not patch the dependencies" >&2; exit 1; }
# The package only ships an upstart job; Ubuntu now uses systemd.
install -D -m 644 "$here/leapd.service" "$work/pkg/lib/systemd/system/leapd.service"
dpkg-deb --root-owner-group -b "$work/pkg" "$patched"

if [ "${1:-}" = --build-only ]; then echo "Built $patched"; exit; fi

echo "Installing (sudo may ask for your password)..."
sudo apt-get install -y --reinstall "$patched"
sudo systemctl daemon-reload
sudo systemctl enable leapd
sudo systemctl restart leapd
sudo udevadm control --reload-rules
sudo udevadm trigger --subsystem-match=usb --action=change

systemctl is-active --quiet leapd || { echo "leapd did not start. See: journalctl -u leapd" >&2; exit 1; }
echo "Done. Plug in the Leap Motion and run scripts/play.sh"
