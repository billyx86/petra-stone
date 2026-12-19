#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$REPO_ROOT/og-image.svg"
OUT="$REPO_ROOT/og-image.png"
WIDTH=1200
HEIGHT=630

usage() {
  echo "Usage: scripts/regen-og-image.sh [--check]" >&2
}

CHECK_MODE=0
if [ $# -gt 1 ]; then
  usage
  exit 1
elif [ $# -eq 1 ]; then
  case "$1" in
    --check)
      CHECK_MODE=1
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage
      exit 1
      ;;
  esac
fi

if ! command -v rsvg-convert >/dev/null 2>&1; then
  echo "Error: rsvg-convert is required to render og-image.svg (install librsvg2-bin on Debian/Ubuntu or librsvg on macOS)." >&2
  exit 1
fi

if [ ! -f "$SRC" ]; then
  echo "Error: source SVG not found at $SRC" >&2
  exit 1
fi

png_dimensions() {
  python3 -c '
import struct, sys, zlib
with open(sys.argv[1], "rb") as f:
    header = f.read(33)
if len(header) < 33 or header[:8] != b"\x89PNG\r\n\x1a\n" or header[8:16] != b"\x00\x00\x00\rIHDR":
    sys.exit(1)
if (zlib.crc32(header[12:29]) & 0xffffffff) != struct.unpack(">I", header[29:33])[0]:
    sys.exit(1)
w, h = struct.unpack(">II", header[16:24])
print(f"{w}x{h}")
' "$1"
}

TMP="$(mktemp "${TMPDIR:-/tmp}/og-image.XXXXXX.png")"
trap 'rm -f "$TMP"' EXIT

rsvg-convert -w "$WIDTH" -h "$HEIGHT" -o "$TMP" "$SRC"

if [ "$CHECK_MODE" -eq 1 ]; then
  if ! command -v python3 >/dev/null 2>&1; then
    echo "Error: python3 is required for --check mode to verify PNG signature and dimensions." >&2
    exit 1
  fi
  if [ ! -f "$OUT" ]; then
    echo "og-image.png is missing" >&2
    echo "regenerate with: scripts/regen-og-image.sh" >&2
    exit 1
  fi
  EXPECTED_DIMS="${WIDTH}x${HEIGHT}"
  RENDERED_DIMS="$(png_dimensions "$TMP" || true)"
  COMMITTED_DIMS="$(png_dimensions "$OUT" || true)"
  if [ "$RENDERED_DIMS" != "$EXPECTED_DIMS" ]; then
    echo "Fresh render of og-image.svg is not a valid ${EXPECTED_DIMS} PNG (got: ${RENDERED_DIMS:-invalid PNG})" >&2
    echo "regenerate with: scripts/regen-og-image.sh" >&2
    exit 1
  fi
  if [ "$COMMITTED_DIMS" = "$EXPECTED_DIMS" ]; then
    echo "og-image.png is up to date"
    exit 0
  else
    echo "og-image.png is invalid or has wrong dimensions (expected: ${EXPECTED_DIMS}, got: ${COMMITTED_DIMS:-invalid PNG})" >&2
    echo "regenerate with: scripts/regen-og-image.sh" >&2
    exit 1
  fi
fi

cp "$TMP" "$OUT"
chmod 0644 "$OUT"
echo "Regenerated $OUT (${WIDTH}x${HEIGHT}) from $SRC"
