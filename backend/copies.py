#!/usr/bin/env python3
"""A real copy of the whole Compass database on this computer, outside the project folder and readable only by you.

The page sends it after a sync. Any SQLite program can open these files:
    compass.sqlite3            the latest
    days/2026-01-31.sqlite3    how the last days you used it ended (KEEP of them)
    months/2026-01.sqlite3     the first one of every month, kept
    before/...sqlite3          the previous one, whenever a new one held much less than before

    python3 backend/copies.py              # list them
    python3 backend/copies.py 2026-01-31   # make a file from that copy that Compass can load (Settings, Backup)
"""
import datetime as dt, json, os, pathlib, re, shutil, sqlite3, sys, tempfile

FOLDER = pathlib.Path(os.environ.get('COMPASS_COPIES') or pathlib.Path.home() / '.local' / 'share' / 'compass')
KEEP, BEFORE, MOST = 7, 10, 300_000_000            # days, copies in before/, bytes
MAGIC = b'SQLite format 3\0'


def read(path):
    db = sqlite3.connect(path.resolve().as_uri() + '?mode=ro&immutable=1', uri=True)
    db.row_factory = sqlite3.Row
    return db


def count(path):
    """How many tasks and journal entries are in it. Fails when the file is damaged or not from Compass."""
    db = read(path)
    try:
        if db.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
            raise ValueError('the copy is damaged')
        return {t: db.execute(f'SELECT count(*) FROM {t} WHERE deleted = 0').fetchone()[0] for t in ('tasks', 'journal')}
    finally:
        db.close()


def place(source, target):
    """Copy a file so that the target is always whole, also when the computer stops halfway."""
    target.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=target.parent, prefix='.new-')         # 0600 from the start
    try:
        with os.fdopen(fd, 'wb') as out, open(source, 'rb') as src:
            shutil.copyfileobj(src, out); out.flush(); os.fsync(out.fileno())
        os.replace(tmp, target)
    except BaseException:
        pathlib.Path(tmp).unlink(missing_ok=True)
        raise


def save(data, now=None):
    now = now or dt.datetime.now()
    if not data.startswith(MAGIC):
        raise ValueError('not a database')
    FOLDER.mkdir(parents=True, exist_ok=True); FOLDER.chmod(0o700)
    latest = FOLDER / 'compass.sqlite3'
    fd, name = tempfile.mkstemp(dir=FOLDER, prefix='.new-')
    new = pathlib.Path(name)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
        try:
            n = count(new)
        except sqlite3.Error as e:
            raise ValueError('the copy is damaged or not from Compass') from e
        try:
            old = count(latest) if latest.exists() else {'tasks': 0, 'journal': 0}
        except (ValueError, sqlite3.Error):
            old = {'tasks': 0, 'journal': 0}
        if sum(old.values()) and not sum(n.values()):
            raise ValueError('nothing in it, so the copy you have stays')
        if any(n[k] < old[k] - max(5, old[k] // 10) for k in n):          # much less than before: maybe a mistake, so keep both
            place(latest, FOLDER / 'before' / f'{now:%Y-%m-%d-%H%M%S}.sqlite3')
            for p in sorted((FOLDER / 'before').glob('*.sqlite3'))[:-BEFORE]:
                p.unlink()
        place(new, latest); place(new, FOLDER / 'days' / f'{now:%Y-%m-%d}.sqlite3')
        month = FOLDER / 'months' / f'{now:%Y-%m}.sqlite3'
        if not month.exists():
            place(new, month)
        for p in sorted((FOLDER / 'days').glob('*.sqlite3'))[:-KEEP]:     # only the oldest go, also after a holiday
            p.unlink()
    finally:
        new.unlink(missing_ok=True)
    return status()


def status():
    latest = FOLDER / 'compass.sqlite3'
    if not latest.exists():
        return {'at': None}
    home = str(pathlib.Path.home())
    return {'at': int(latest.stat().st_mtime), **count(latest), 'days': len(list((FOLDER / 'days').glob('*.sqlite3'))), 'folder': re.sub('^' + re.escape(home), '~', str(FOLDER))}


def loadable(path):
    """The same data as "Download a backup" gives. Loading it adds what is missing and changes nothing that is there."""
    db = read(path)
    try:
        there = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}      # an older copy has fewer tables
        def rows(t): return [dict(r) for r in db.execute(f'SELECT * FROM {t} WHERE deleted = 0')] if t in there else []
        return {'app': 'compass', 'version': 5,
                'directions': [{'id': r['id'], 'name': r['name'], 'archived': r.get('archived') == 1} for r in rows('directions')],
                'goals': [{'id': r['id'], 'name': r['name'], 'directionId': r['direction_id'], 'archived': r.get('archived') == 1} for r in rows('goals')],
                'tasks': [{'id': r['id'], 'title': r['title'], 'notes': r['notes'], 'due': r['due'], 'goalId': r['goal_id'], 'done': bool(r['done']), 'completedAt': r['completed_at'], 'created': r['created'],
                           'starred': bool(r['starred']), 'repeat': r['repeat_rule'], 'rank': r['rank'], 'at': r.get('at'), 'minutes': r.get('minutes'), 'remind': r.get('remind'), 'archived': r.get('archived') == 1, 'anchor': r.get('anchor') == 1} for r in rows('tasks')],
                'days': {r['date']: {'sleep': r['sleep'], 'quality': r['quality']} for r in rows('days')},
                'journal': [{k: r[k] for k in ('id', 'at', 'date', 'mood', 'note', 'battery', 'topics')} for r in rows('journal')],
                'workouts': [{'date': r['date'], 'start': r['start'], 'finish': r['finish'], 'name': r['name'], 'kind': r['kind'], 'avg': r['hr_avg'], 'max': r['hr_max']} for r in rows('workouts')],
                'blocks': [{k: r[k] for k in ('id', 'name', 'date', 'at', 'minutes', 'days', 'skip')} for r in rows('blocks')],
                'sessions': [{k: r[k] for k in ('at', 'date', 'minutes', 'task')} for r in rows('sessions')]}
    finally:
        db.close()


def main(args):
    files = sorted(FOLDER.glob('*/*.sqlite3')) + [p for p in [FOLDER / 'compass.sqlite3'] if p.exists()]
    if not args:
        for p in files:
            n = count(p); print(f"{p.relative_to(FOLDER)}   {n['tasks']} tasks, {n['journal']} journal entries")
        return print(f'In {FOLDER}' if files else 'No copies yet. Start Compass with scripts/serve.py and sign in there.')
    found = [p for p in files if p.stem == args[0]]
    if not found:
        sys.exit('No copy with that name. Run this without a name to see them all.')
    target = FOLDER / f'load-{args[0]}.json'
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(loadable(found[0]), f, ensure_ascii=False)
    print(f'Made {target}\nLoad it in Compass: Settings, Backup, Load a backup. It adds what is missing; what you have stays.')


if __name__ == '__main__':
    main(sys.argv[1:])
