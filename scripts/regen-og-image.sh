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

hash_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    echo "Error: neither sha256sum nor shasum found." >&2
    exit 1
  fi
}

TMP="$(mktemp "${TMPDIR:-/tmp}/og-image.XXXXXX.png")"
trap 'rm -f "$TMP"' EXIT

rsvg-convert -w "$WIDTH" -h "$HEIGHT" -o "$TMP" "$SRC"

if [ "$CHECK_MODE" -eq 1 ]; then
  if [ ! -f "$OUT" ]; then
    echo "og-image.png is missing" >&2
    echo "regenerate with: scripts/regen-og-image.sh" >&2
    exit 1
  fi
  EXPECTED_HASH="$(hash_file "$TMP")"
  ACTUAL_HASH="$(hash_file "$OUT")"
  if [ "$EXPECTED_HASH" = "$ACTUAL_HASH" ]; then
    echo "og-image.png is up to date"
    exit 0
  else
    echo "og-image.png is out of date (committed: $ACTUAL_HASH, generated: $EXPECTED_HASH)" >&2
    echo "regenerate with: scripts/regen-og-image.sh" >&2
    exit 1
  fi
fi

cp "$TMP" "$OUT"
chmod 0644 "$OUT"
echo "Regenerated $OUT (${WIDTH}x${HEIGHT}) from $SRC"
