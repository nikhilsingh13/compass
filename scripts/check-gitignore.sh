#!/usr/bin/env bash
# Checks that .gitignore keeps personal data out of git and lets source files in.
# Run from anywhere:  bash scripts/check-gitignore.sh
# Passing means the rules below hold. If you change .gitignore, run this again.
cd "$(dirname "$0")/.." || exit 1

must_ignore=(
  "compass-backup-2026-12-08.json" "compass-backup-2026-12-08 (1).json"
  "garmin-export/anything.json" "export.zip" "sleep.csv" "activity.fit" "run.gpx" "run.tcx"
  "notes.txt" "tasks.xlsx" "inbox.mbox" "Screenshot From today.png" "private/notes.txt" "data/days.json"
  ".env" ".env.local" "client_secret_1.json" "google-services.json"
  "key.pem" "id_rsa" "my.keystore" "app.apk"
  "node_modules/x" "android/app/build/x" ".claude/settings.local.json"
)
must_keep=(
  ".env.example" "app.js" "index.html" "style.css" "vendor/fullcalendar.min.js" "vendor/roboto/OFL.txt"
  "manifest.json" "package.json" "capacitor.config.json" "README.md" ".gitignore"
  "scripts/check-gitignore.sh"
)

fail=0
for p in "${must_ignore[@]}"; do
  git check-ignore -q -- "$p" || { echo "FAIL: should be ignored but is not: $p"; fail=1; }
done
for p in "${must_keep[@]}"; do
  git check-ignore -q -- "$p" && { echo "FAIL: should be tracked but is ignored: $p"; fail=1; }
done

# Anything currently tracked or staged that looks personal?
bad=$(git ls-files | grep -Ei '(compass-backup|\.zip$|\.fit$|\.csv$|\.env$|\.pem$|\.key$|client_secret)' || true)
[ -n "$bad" ] && { echo "FAIL: personal-looking files are tracked by git:"; echo "$bad"; fail=1; }

if [ $fail -eq 0 ]; then echo "OK: .gitignore holds (${#must_ignore[@]} must-ignore, ${#must_keep[@]} must-keep, nothing risky tracked)"; fi
exit $fail
