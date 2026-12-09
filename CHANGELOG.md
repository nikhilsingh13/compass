# Changelog

Versioning: `MAJOR.MINOR.PATCH` (semantic versioning).
Each release is a git tag (`v0.1.0`). Newest first.

## 0.2.0
- Star a task; starred tasks sort first in every list (database migration 2, old data and old sync files still load).
- Directions & goals start folded and only build what you open.
- Weather: clear messages when location fails, and they survive a page redraw.
- Backup import keeps stars. Neutral wording in the goal and direction prompts.

## 0.1.0
First commit. Static site, local SQLite (WASM, in a worker) with optional Google Drive sync,
Direction → Goal → Task hierarchy, Now dashboard, calendar, focus timer, connectors (manual, weather).
Code split into `core/`, `db/`, `sync/`, `ui/`, `features/`, `connectors/`, `pages/`.
