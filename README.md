# Compass

A calm place for tasks, focus and daily data. A static website: no server, no build step, no Node. The data lives in a SQLite database inside your own browser and (optionally) syncs through a hidden file in your own Google Drive.

## Run it

```
python3 scripts/serve.py                              # from this folder; like http.server but never lets the browser keep old files
```
Open http://localhost:8000 in Chrome.

## Where things are

```
index.html            the page skeleton (header, panels, dialog)
css/app.css           all styling, dark and light
src/main.js           start-up: wires everything together (read this first)
src/core/             data in memory and what you can do to it
    state.js            the data + save/redraw (commit)
    model.js            addTask, deleteGoal, ... (pages call these, never edit arrays directly)
    router.js           which page is showing
    settings.js dates.js storage.js
src/db/               the SQLite database: db.js (main thread) and db-worker.js (the worker that runs SQL)
src/sync/             Google sign-in and Drive sync
    sync.js             when and what to sync
    google-auth.js drive.js crypto.js keystore.js
src/ui/               drawing helpers: dom.js widgets.js lists.js edit-dialog.js
src/features/         pieces of the screen: calendar/, focus/ (timer, music), rail.js (right panel), panels.js, header buttons
src/connectors/       data sources: manual, weather, google, planned ones. index.js lists them
src/pages/            one file per page: now, daily, directions, tasks, focus, settings
vendor/               third-party code (FullCalendar, SQLite-WASM), not edited
tests/                data.html (database, sync, encryption) and smoke.html (clicks through every page)
scripts/              run-tests.sh, browser-test.sh, check-gitignore.sh, ms-todo-to-compass.py
```

## Rules the code follows

- A page file exports `render(root)` and draws from `state`. It changes data only through `model.js`.
- `commit()` saves to the database and redraws everything. That is the only way data changes reach the screen.
- Each file has one job, and says which in its first line.
- To add a data source: copy `src/connectors/manual.js`, add it to the list in `src/connectors/index.js`.

## Test

```
bash scripts/run-tests.sh
```
Needs `google-chrome` and `python3`. It runs the database/sync/encryption tests, clicks through every page of the app, and checks `.gitignore` still protects private files. To see exactly what a change did to the screens, run `scripts/run-tests.sh snapshot before`, make the change, run it again with `after`, then `diff /tmp/compass-test-out/before.txt /tmp/compass-test-out/after.txt`.

## Privacy

Everything stays in your browser unless you sign in with Google. Then one file goes to a hidden folder of YOUR Drive (permission `drive.appdata`: Compass cannot see anything else there). You can add a passphrase so the file is encrypted before it leaves the browser. Backups, secrets and personal data are kept out of git by `.gitignore`; `scripts/check-gitignore.sh` verifies it.

## Versions and hooks

- Releases follow semantic versioning and are listed in `CHANGELOG.md`; each one is a git tag.
- After cloning, run `git config --local core.hooksPath scripts/hooks` once. The `pre-commit` hook then refuses commits
  with a real-mailbox author address, forbidden files, secret-looking text, or words listed in `private/forbidden-words.txt`.
- Third-party code in `vendor/`: FullCalendar (MIT), `@sqlite.org/sqlite-wasm` (Apache-2.0).
