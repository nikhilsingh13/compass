"""What the Compass page can ask the helper: /api/status, /api/metrics, /api/mail, /api/portfolio, /api/plan, /api/advice, /api/topics, /api/place.
Answers are cached, so opening the page ten times does not sign in ten times."""
import datetime as dt, threading, time
import garmin, ghostfolio, mail, place, store, suggest, withings

DEVICES = {'garmin': garmin, 'withings': withings}
_cache, _locks, _guard = {}, {}, threading.Lock()
_asked = {}                                         # device -> when it last answered


def cached(key, seconds, make):
    """(value, error). Failures are remembered for 10 minutes (an hour after "too many requests")."""
    with _guard:
        lock = _locks.setdefault(key, threading.Lock())
    with lock:
        hit = _cache.get(key)
        if hit and time.time() < hit[0]:
            return hit[1], hit[2]
        try:
            value, error = make(), None
        except Exception as e:
            value, error, seconds = None, str(e)[:200] or type(e).__name__, 3600 if getattr(e, 'status', 0) == 429 else 600
        _cache[key] = (time.time() + seconds, value, error)
        return value, error


def device_rows(name):
    """The last 14 days. Older days are kept on disk; only new days, today and yesterday are fetched again."""
    today = dt.date.today()
    days = [str(today - dt.timedelta(days=n)) for n in range(14)]
    old, version = store.load('cache-' + name, {}), getattr(DEVICES[name], 'VERSION', 1)
    if old.get('v', 1) != version or 'days' not in old:
        old = {'days': [], 'rows': []}
    need = [d for d in days if d in days[:2] or d not in old['days']]
    if hasattr(DEVICES[name], 'update') and set(days) <= set(old['days']):
        fresh = DEVICES[name].update(days[1], days[0], any(r['date'] == days[0] and r['metric'] == 'sleep.hours' for r in old['rows']))
    else:
        fresh = DEVICES[name].fetch(need)
    got = {(r['date'], r['metric']) for r in fresh}
    rows = [r for r in old['rows'] if r['date'] in days and (r['date'], r['metric']) not in got] + fresh
    store.save('cache-' + name, {'v': version, 'days': days, 'rows': rows})
    _asked[name] = int(time.time())
    return rows


def metrics():
    rows, errors = [], {}
    for name, src in DEVICES.items():
        if src.configured():
            got, err = cached(name, 3600, lambda name=name: device_rows(name))
            if err:
                errors[name] = err
            rows += [{**r, 'source': name} for r in got or []]
    return {'rows': rows, 'errors': errors, 'at': dict(_asked)}


def single(key, src, seconds):
    if not src.configured():
        return {'data': None, 'error': None}
    data, error = cached(key, seconds, src.fetch)
    return {'data': data, 'error': error}


def energy(facts):
    """Judged once per set of facts, so looking through your tasks stays quick."""
    value, error = cached('energy:' + facts, 21600, lambda: suggest.judge(facts))
    if error:
        raise RuntimeError(error)
    return value


def handle(method, path, body):
    """Returns (status, answer)."""
    if (method, path) == ('GET', '/api/status'):
        return 200, {'helper': 1, 'model': suggest.model(),
                     'sources': {n: s.configured() for n, s in {**DEVICES, 'mail': mail, 'ghostfolio': ghostfolio}.items()}}
    if (method, path) == ('GET', '/api/metrics'):
        return 200, metrics()
    if (method, path) == ('GET', '/api/mail'):
        return 200, single('mail', mail, 1800)
    if (method, path) == ('GET', '/api/portfolio'):
        return 200, single('portfolio', ghostfolio, 3600)
    if (method, path) == ('POST', '/api/plan'):
        words = body.get('text') if isinstance(body, dict) else None
        if not isinstance(words, str) or not words.strip() or len(words) > 6000:
            return 400, {'error': 'text missing or too long'}
        try:
            return 200, {'tasks': suggest.plan(words)}
        except Exception as e:
            return 200, {'tasks': None, 'error': str(e)[:200]}
    if (method, path) == ('POST', '/api/topics'):
        words, known = (body.get('text'), body.get('known')) if isinstance(body, dict) else (None, None)
        if not isinstance(words, str) or not words.strip() or len(words) > 2000 or not isinstance(known, list) or not all(isinstance(k, str) for k in known):
            return 400, {'error': 'text or known missing'}
        try:
            return 200, {'topics': suggest.topics(words, [k[:30] for k in known[:40]])}
        except Exception as e:
            return 200, {'topics': None, 'error': str(e)[:200]}
    if (method, path) == ('POST', '/api/place'):
        lat, lon = (body.get('lat'), body.get('lon')) if isinstance(body, dict) else (None, None)
        if not all(type(v) in (int, float) and abs(v) <= most for v, most in ((lat, 90), (lon, 180))):
            return 400, {'error': 'lat or lon missing'}
        found, error = cached(f'place:{lat:.3f},{lon:.3f}', 600, lambda: place.name(lat, lon))
        return 200, {'name': found, 'error': error}
    if (method, path) == ('POST', '/api/advice'):
        titles, facts = (body.get('titles'), body.get('facts')) if isinstance(body, dict) else (None, None)
        if not isinstance(titles, list) or not 0 < len(titles) <= 10 or not all(isinstance(t, str) and t.strip() for t in titles) or not isinstance(facts, str):
            return 400, {'error': 'titles or facts missing'}
        titles, facts = [t[:200] for t in titles], facts[:400]
        data, error = cached('advice:' + repr((titles, facts)), 21600, lambda: suggest.advice(titles, facts, energy))
        return 200, {'advice': data, 'error': error}
    return 404, {'error': 'unknown'}
