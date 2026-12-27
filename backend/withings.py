"""Withings: weight, body composition and sleep through their public API. Needs your own (free) developer app."""
import datetime as dt, secrets, time, urllib.parse
import store, web

API = 'https://wbsapi.withings.net'
VERSION = 2                                        # raise this when fetch() brings more: the kept days are then read again


def configured():
    return bool((store.load('withings') or {}).get('refresh_token'))


def call(path, form, token=None):
    r = web.request(f'{API}/{path}', form=form, token=token)
    if r.get('status') != 0:                       # Withings reports errors inside a 200 answer
        raise RuntimeError(f'Withings refused (status {r.get("status")}): {str(r.get("error", ""))[:120]}')
    return r['body']


def authorize_url(c):
    return 'https://account.withings.com/oauth2_user/authorize2?' + urllib.parse.urlencode({
        'response_type': 'code', 'client_id': c['client_id'], 'scope': 'user.metrics,user.activity',
        'redirect_uri': c['redirect_uri'], 'state': c['state']})


def get_token(c, **grant):
    b = call('v2/oauth2', {'action': 'requesttoken', 'client_id': c['client_id'], 'client_secret': c['client_secret'], **grant})
    c.update(access_token=b['access_token'], refresh_token=b['refresh_token'], expires=time.time() + b['expires_in'] - 120)
    store.save('withings', c)                      # the refresh token changes every time: save it at once
    return c


def finish_setup(c, pasted):
    q = urllib.parse.parse_qs(urllib.parse.urlparse(pasted).query)
    if q.get('state') != [c.pop('state')]:
        raise RuntimeError('that address does not belong to this sign-in; start again')
    get_token(c, grant_type='authorization_code', code=q['code'][0], redirect_uri=c['redirect_uri'])


def new_state():
    return secrets.token_urlsafe(16)


def sleep_rows(series):
    best = {}
    for s in series:                               # naps also appear: keep the longest sleep of a day
        d = s.get('data') or {}
        if d.get('total_sleep_time') and d['total_sleep_time'] > best.get(s['date'], {}).get('total_sleep_time', 0):
            best[s['date']] = d
    out = []
    for date, d in best.items():
        out.append({'date': date, 'metric': 'sleep.hours', 'value': round(d['total_sleep_time'] / 3600, 1)})
        if d.get('sleep_score') is not None:
            out.append({'date': date, 'metric': 'sleep.score', 'value': d['sleep_score']})
    return out


# What a scale can measure: Withings' number for it -> our name.
SCALE = {1: 'weight.kg', 6: 'body.fat', 8: 'body.fatkg', 76: 'body.muscle', 77: 'body.water', 88: 'body.bone', 170: 'body.visceral', 11: 'scale.pulse', 226: 'body.kcal', 227: 'body.age'}


def scale_rows(groups):
    latest = {}
    for g in sorted(groups, key=lambda g: g['date']):
        for m in g['measures']:
            if m['type'] in SCALE:
                latest[dt.datetime.fromtimestamp(g['date']).strftime('%Y-%m-%d'), SCALE[m['type']]] = round(m['value'] * 10 ** m['unit'], 1)
    return [{'date': d, 'metric': metric, 'value': v} for (d, metric), v in latest.items()]


def fetch(days):
    c = store.load('withings')
    if time.time() > c.get('expires', 0):
        c = get_token(c, grant_type='refresh_token', refresh_token=c['refresh_token'])
    start = int(dt.datetime.strptime(min(days), '%Y-%m-%d').timestamp())
    scale = call('measure', {'action': 'getmeas', 'meastypes': ','.join(map(str, SCALE)), 'category': 1, 'startdate': start, 'enddate': int(time.time())}, c['access_token'])
    sleep = call('v2/sleep', {'action': 'getsummary', 'startdateymd': min(days), 'enddateymd': max(days),
                              'data_fields': 'total_sleep_time,sleep_score'}, c['access_token'])
    return scale_rows(scale['measuregrps']) + sleep_rows(sleep['series'])
