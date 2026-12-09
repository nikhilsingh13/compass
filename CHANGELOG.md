# Changelog

Versioning: `MAJOR.MINOR.PATCH` (semantic versioning).
Each release is a git tag (`v0.1.0`). Newest first.

## 0.1.0
First commit. Static site, local SQLite (WASM, in a worker) with optional Google Drive sync,
Direction → Goal → Task hierarchy, Now dashboard, calendar, focus timer, connectors (manual, weather).
Code split into `core/`, `db/`, `sync/`, `ui/`, `features/`, `connectors/`, `pages/`.
