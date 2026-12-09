#!/usr/bin/env bash
# Run a test page in headless Chrome with a fresh profile and print what it reported.
# Usage: scripts/browser-test.sh tests/smoke.html#label [seconds] [report-name]   (needs google-chrome and python3)
set -u
PAGE="$1"; WAIT="${2:-60}"; NAME="${3:-${PAGE##*#}}"; [ "$NAME" = "$PAGE" ] && NAME="$(basename "${PAGE%%#*}" .html)"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; OUT="${COMPASS_TEST_OUT:-/tmp/compass-test-out}"; PORT="${COMPASS_TEST_PORT:-8001}"
mkdir -p "$OUT"; rm -f "$OUT/$NAME.txt"
python3 "$ROOT/scripts/test-server.py" "$PORT" "$OUT" & SRV=$!
PROFILE="$(mktemp -d)"
google-chrome --headless=new --disable-gpu --no-first-run --user-data-dir="$PROFILE" "http://127.0.0.1:$PORT/$PAGE" >/dev/null 2>&1 & CH=$!
for _ in $(seq "$WAIT"); do [ -s "$OUT/$NAME.txt" ] && break; sleep 1; done
kill "$CH" "$SRV" 2>/dev/null; sleep 1; kill -9 "$CH" 2>/dev/null; rm -rf "$PROFILE"
if [ -s "$OUT/$NAME.txt" ]; then echo "report: $OUT/$NAME.txt"; else echo "no report within ${WAIT}s"; exit 1; fi
