"""Where the helper keeps logins and cached numbers: outside this repo, readable only by you."""
import json, os, pathlib, tempfile

CONFIG = pathlib.Path(os.environ.get('COMPASS_CONFIG') or pathlib.Path.home() / '.config' / 'compass')


def load(name, default=None):
    try:
        return json.loads((CONFIG / f'{name}.json').read_text())
    except FileNotFoundError:
        return default


def save(name, value):
    CONFIG.mkdir(parents=True, exist_ok=True)
    CONFIG.chmod(0o700)
    fd, tmp = tempfile.mkstemp(dir=CONFIG)          # mkstemp files are 0600 from the start
    with os.fdopen(fd, 'w') as f:
        json.dump(value, f)
    os.replace(tmp, CONFIG / f'{name}.json')


def forget(name):
    (CONFIG / f'{name}.json').unlink(missing_ok=True)
