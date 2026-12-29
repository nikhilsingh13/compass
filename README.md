# Compass

A calm place for tasks, focus and daily data. A static website: no build step, no Node, and no server needed. An optional helper on your own computer adds Garmin, Withings, mail, Ghostfolio and a local model. The data lives in a SQLite database inside your own browser and (optionally) syncs through a hidden file in your own Google Drive.

## Run it

```
python3 scripts/serve.py                              # from this folder; also starts the helper
```
Open http://localhost:8000 in Chrome.

## Where things are

```
index.html            the page skeleton (the sky, header, page links, the two bars, dialog)
css/app.css           all styling, light and dark
src/main.js           start-up: wires everything together (read this first)
src/core/             data in memory and what you can do to it
    state.js            the data + save/redraw (commit)
    model.js            addTask, deleteGoal, ... (pages call these, never edit arrays directly)
    router.js           which page is showing
    repeat.js           when a repeating task comes back
    brief.js            Today: the order of tasks, the order of the arrows, facts about the day, splitting text without a model
    settings.js dates.js storage.js
src/db/               the SQLite database: db.js (main thread) and db-worker.js (the worker that runs SQL)
src/sync/             Google sign-in and Drive sync
    sync.js             when and what to sync
    google-auth.js drive.js crypto.js keystore.js
src/ui/               drawing helpers: dom.js widgets.js lists.js edit-dialog.js
src/features/         pieces of the screen: calendar/, focus/ (timer, sounds), sky.js (sun, moon, stars by the real time), appearance.js (light, dark, automatic), sidebars.js (folding), conditions.js (the Your day bar), quick-add.js (the + in the corner), task-finder.js (tasks from a journal entry), backup.js, nav-menu.js
src/connectors/       data sources: manual, weather, google, and helper-sources.js (Garmin, Withings, mail, Ghostfolio). index.js lists them
backend/              the optional helper (Python): api.py, one file per source, suggest.py (local model), setup.py
src/pages/            one file per page: now (Today), daily, tasks (with directions, its by-goal half), journal, settings
vendor/               third-party code (FullCalendar, SQLite-WASM, the Roboto font), not edited
tests/                data.html (database, sync, encryption), weather.html, repeat.html, brief.html, sky.html (times of the day), helper.html (pretend helper), smoke.html (clicks through every page) and test_backend.py
scripts/              run-tests.sh, browser-test.sh, check-gitignore.sh, serve.py (dev server), test-server.py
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
Needs `google-chrome` and `python3`. It runs the database/sync/encryption, weather, repeat, brief and helper tests, clicks through every page of the app, and checks `.gitignore` still protects private files. To see exactly what a change did to the screens, run `scripts/run-tests.sh snapshot before`, make the change, run it again with `after`, then `diff /tmp/compass-test-out/before.txt /tmp/compass-test-out/after.txt`.

## Optional: the helper

`scripts/serve.py` answers under `/api/` for the page at http://localhost:8000. Only your own computer can reach it. Connect what you want, once, in a terminal; add `off` to disconnect:

```
python3 backend/setup.py garmin        # sleep, Body Battery, heart rate, steps, weight (official Personal API; make a key on connect.garmin.com)
python3 backend/setup.py withings      # weight, body composition and sleep (needs your own free Withings developer app; stop scripts/serve.py first)
python3 backend/setup.py mail          # digest from senders and subjects only, read-only (Gmail: use an app password)
python3 backend/setup.py ghostfolio    # how close to a million, under goals with "million" or "1M" in the name
```

Logins are kept in `~/.config/compass`, readable only by you. If [Ollama](https://ollama.com) is running, its first model gives journal entries a topic, finds tasks in them and advises on today's task (choose another with `COMPASS_MODEL=name`). What you write, task titles, sleep and mail subjects go only to that local model.

## Your own copy of the database

Run Compass on your computer (`python3 scripts/serve.py`), open http://localhost:8000 and sign in to Google. After each sync the helper keeps the whole database as a file in `~/.local/share/compass`, readable only by you: the latest, the last 7 days you used it, and one for every month. The files are not encrypted; any SQLite program opens them. To get something back:

```
python3 backend/copies.py              # which copies there are
python3 backend/copies.py 2026-01-31   # makes a file you can load in Settings, Backup
```

## Privacy

Everything stays on your computer unless you switch on weather or sign in with Google. Weather sends a rounded location (about 10 km) and your IP address to [Open-Meteo](https://open-meteo.com/), whose weather data is used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Garmin and Withings numbers are part of the synced data; mail and portfolio are never stored in the browser or synced. With Google, one file goes to a hidden folder of YOUR Drive (permission `drive.appdata`: Compass cannot see anything else there). You can add a passphrase so the file is encrypted before it leaves the browser. Backups, secrets and personal data are kept out of git by `.gitignore`; `scripts/check-gitignore.sh` verifies it.

With "Use my location" and the helper running, the helper asks OpenStreetMap's Nominatim for the name of the place. It gets your position rounded to about 100 m, only when you moved to a place it does not know yet; the last 50 are kept in `~/.config/compass`. Its [usage policy](https://operations.osmfoundation.org/policies/nominatim/) applies: at most one request a second, personal use, credit to OpenStreetMap. To use another server, put `{"url": "https://..."}` in `~/.config/compass/place.json`.

## Versions and hooks

- Releases follow semantic versioning and are listed in `CHANGELOG.md`; each one is a git tag.
- After cloning, run `git config --local core.hooksPath scripts/hooks` once. The `pre-commit` hook then refuses commits
  with a real-mailbox author address, forbidden files, secret-looking text, or words listed in `private/forbidden-words.txt`.
- Third-party code in `vendor/`: FullCalendar (MIT), `@sqlite.org/sqlite-wasm` (Apache-2.0), Roboto (SIL Open Font License, latin letters only).
