# Changelog

Versioning: `MAJOR.MINOR.PATCH` (semantic versioning).
Each release is a git tag (`v0.1.0`). Newest first.

## 0.3.0
- Repeating tasks. The Repeat menu offers every day, weekdays, every week, every month and every N days; yearly, chosen weekdays and "nth weekday of the month" rules are kept when they come in from a backup or import. Daily and every-N-days count from the day you finish; weekly, monthly and yearly stay on their dates (a monthly task on the 31st stays on the 31st, or the month's last day). Finishing keeps a done copy.
- Focus timer: "Focus on this" shows Focusing and the minutes so far, with Stop; stopping early, skipping or switching task saves the minutes focused; the timer survives a reload; the task menu lists only today's and overdue tasks; "Focus on this" always starts focus time, never a break.
- Settings lists only connectors that work; the planned ones are named on one "Coming later" line.
- Repeat shown as a small mark on the task row; backup import keeps repeat rules (database migration 3, old sync files still load).
- `scripts/serve.py`: dev server that never caches, so the page can't half-update.
- Test fixes: the smoke test no longer downloads backup files, and its own checks now fail the run.

## 0.2.0
- Star a task; starred tasks sort first in every list (database migration 2, old data and old sync files still load).
- Directions & goals start folded and only build what you open.
- Weather: clear messages when location fails, and they survive a page redraw.
- Backup import keeps stars. Neutral wording in the goal and direction prompts.

## 0.1.0
First commit. Static site, local SQLite (WASM, in a worker) with optional Google Drive sync,
Direction → Goal → Task hierarchy, Now dashboard, calendar, focus timer, connectors (manual, weather).
Code split into `core/`, `db/`, `sync/`, `ui/`, `features/`, `connectors/`, `pages/`.
