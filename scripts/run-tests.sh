#!/usr/bin/env bash
# Run every automated check. Exit code 0 only if all pass.
#   scripts/run-tests.sh             run everything
#   scripts/run-tests.sh snapshot X  also keep the page-by-page record as /tmp/compass-test-out/X.txt, to diff against another run
set -u
cd "$(dirname "$0")/.."
OUT="${COMPASS_TEST_OUT:-/tmp/compass-test-out}"; fail=0
echo "== data layer, sync and encryption (tests/data.html)"
bash scripts/browser-test.sh 'tests/data.html#all' 120 data >/dev/null || fail=1
tail -1 "$OUT/data.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/data.txt" 2>/dev/null || fail=1
echo "== weather location messages (tests/weather.html)"
bash scripts/browser-test.sh tests/weather.html 30 weather >/dev/null || fail=1
tail -1 "$OUT/weather.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/weather.txt" 2>/dev/null || fail=1
echo "== repeat rules (tests/repeat.html)"
bash scripts/browser-test.sh tests/repeat.html 30 repeat >/dev/null || fail=1
tail -1 "$OUT/repeat.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/repeat.txt" 2>/dev/null || fail=1
echo "== the brief's rules (tests/brief.html)"
bash scripts/browser-test.sh tests/brief.html 30 brief >/dev/null || fail=1
tail -1 "$OUT/brief.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/brief.txt" 2>/dev/null || fail=1
echo "== the sky, light and dark (tests/sky.html)"
bash scripts/browser-test.sh tests/sky.html 60 sky >/dev/null || fail=1
tail -1 "$OUT/sky.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/sky.txt" 2>/dev/null || fail=1
echo "== the living scene (tests/scene.html)"
bash scripts/browser-test.sh tests/scene.html 60 scene >/dev/null || fail=1
tail -1 "$OUT/scene.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/scene.txt" 2>/dev/null || fail=1
echo "== damaged data (tests/damaged.html)"
bash scripts/browser-test.sh tests/damaged.html 60 damaged >/dev/null || fail=1
tail -1 "$OUT/damaged.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/damaged.txt" 2>/dev/null || fail=1
echo "== the page with a pretend helper (tests/helper.html)"
bash scripts/browser-test.sh tests/helper.html 60 helper >/dev/null || fail=1
tail -1 "$OUT/helper.txt" 2>/dev/null; grep -q "ALL PASSED" "$OUT/helper.txt" 2>/dev/null || fail=1
echo "== the helper itself (tests/test_backend.py)"
python3 tests/test_backend.py 2>&1 | tail -1; [ "${PIPESTATUS[0]}" = 0 ] || fail=1
echo "== every page and button (tests/smoke.html)"
label="${2:-smoke}"
bash scripts/browser-test.sh "tests/smoke.html#$label" 120 "$label" >/dev/null || fail=1
errs=$(grep -A99 '^## errors' "$OUT/$label.txt" 2>/dev/null | head -1)
echo "$errs"; echo "$errs" | grep -q '(0)' || { fail=1; grep -A20 '^## errors' "$OUT/$label.txt"; }
echo "== .gitignore protects private files"
out=$(bash scripts/check-gitignore.sh 2>&1) || fail=1; echo "$out" | tail -1
[ $fail = 0 ] && echo "ALL CHECKS PASSED" || echo "SOMETHING FAILED"
exit $fail
