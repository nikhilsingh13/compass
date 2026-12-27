"""Garmin: sleep (length, score, times, stages, stress, oxygen, breathing), Body Battery on waking, resting heart rate, steps and weight, through Garmin's official Personal API.
You make the key yourself on connect.garmin.com. The key gives a token for 24 hours, and the token reads the data.
Garmin publishes no number for its limits, so this asks for little: four requests for a new day, then one an hour (two while last night's sleep is missing)."""
import datetime as dt, hashlib, json, time
import store, web

API = 'https://personal.connectapi.garmin.com'
TOKEN = '/personalapitoken-service/personal-api/personal-api-key/token'


def configured():
    return store.load('garmin') is not None


def key_mark(key):
    return hashlib.sha256(key.encode()).hexdigest()


def new_token(key):
    try:
        answer = web.request(API + TOKEN, method='POST', auth='ApiKey ' + key, text=True).strip()
    except web.HttpError as e:
        if e.status in (401, 403):
            raise RuntimeError('Garmin did not accept the key. It may have expired: make a new one and run setup again') from None
        raise
    if answer.startswith('{'):
        answer = json.loads(answer).get('access_token', '')
    answer = answer.strip('"')
    if answer.count('.') != 2 or any(c.isspace() for c in answer):
        raise RuntimeError('Garmin answered with something that is not a token')
    return answer


def token(key):
    """Today's token: kept on disk, so a restart does not ask for a new one."""
    kept = store.load('garmin-token') or {}
    if kept.get('for') == key_mark(key) and time.time() < kept.get('until', 0):
        return kept['token']
    fresh = new_token(key)
    store.save('garmin-token', {'for': key_mark(key), 'token': fresh, 'until': time.time() + 23 * 3600})
    return fresh


def get(path):
    key = store.load('garmin')['key']
    try:
        return web.request(API + path, token=token(key))
    except web.HttpError as e:
        if e.status != 401:
            raise
    store.forget('garmin-token')                   # the token ended early: get one new one and try once more
    return web.request(API + path, token=token(key))


def row(date, metric, value):
    return [] if value is None or not date else [{'date': date, 'metric': metric, 'value': value}]


def clock(ms):
    """Garmin's local time stamp as minutes after midnight."""
    return None if ms is None else ms // 60000 % 1440


def minutes(seconds):
    return None if seconds is None else round(seconds / 60)


def sleep_rows(nights):
    out = []
    for n in nights or []:
        seconds, score = n.get('sleepTimeSeconds'), ((n.get('sleepScores') or {}).get('overall') or {}).get('value')
        out += row(n.get('calendarDate'), 'sleep.hours', round(seconds / 3600, 1) if seconds else None) + row(n.get('calendarDate'), 'sleep.score', score)
        if seconds:
            for metric, value in (('sleep.start', clock(n.get('sleepStartTimestampLocal'))), ('sleep.end', clock(n.get('sleepEndTimestampLocal'))),
                                  ('sleep.deep', minutes(n.get('deepSleepSeconds'))), ('sleep.rem', minutes(n.get('remSleepSeconds'))),
                                  ('sleep.stress', n.get('avgSleepStress')), ('spo2', n.get('averageSpO2Value')), ('breathing', n.get('averageRespirationValue'))):
                out += row(n.get('calendarDate'), metric, value)
    return out


def day_rows(answer):
    out = []
    for d in (answer or {}).get('data') or []:
        out += row(d.get('calendarDate'), 'steps', ((d.get('movement') or {}).get('steps') or {}).get('value'))
        out += row(d.get('calendarDate'), 'hr.resting', (d.get('heartRate') or {}).get('restingValue'))
    return out


def weight_rows(answer):
    out = []
    for d in (answer or {}).get('dailyWeightSummaries') or []:
        w = (d.get('latestWeight') or {}).get('weight')
        if w:                                      # documented in kilograms; Garmin's own app uses grams, so accept both
            out += row(d.get('summaryDate'), 'weight.kg', round(w / 1000 if w > 1000 else w, 1))
    return out


def now_rows(day):
    """What changes during the day, in one request."""
    d = get(f'/usersummary-service/usersummary/daily?calendarDate={day}') or {}
    metres, synced = d.get('wellnessDistanceMeters'), d.get('lastSyncTimestampGMT')
    values = {'steps': d.get('totalSteps'), 'distance': metres and round(metres / 1000, 1), 'floors': None if d.get('floorsAscended') is None else round(d['floorsAscended']),
              'hr.resting': d.get('restingHeartRate'), 'hr.min': d.get('minHeartRate'), 'hr.max': d.get('maxHeartRate'),
              'body.battery': d.get('bodyBatteryAtWakeTime'), 'body.now': d.get('bodyBatteryMostRecentValue'),
              'stress.day': d.get('averageStressLevel'), 'spo2.min': d.get('lowestSpo2'), 'breathing.day': d.get('avgWakingRespirationValue'),
              'synced': synced and int(dt.datetime.fromisoformat(synced[:19] + '+00:00').timestamp())}     # when the watch last reached Garmin
    return [r for metric, value in values.items() if not (metric == 'stress.day' and (value or 0) < 0) for r in row(day, metric, value)]     # Garmin says -1 for "no stress measured"


def update(yesterday, today, has_sleep):
    """The hourly visit, once a day's first full fetch is done. When the night arrives, both days are read once more in full."""
    if has_sleep:
        return now_rows(today)
    if sleep_rows(get(f'/sleep-service/sleep/dailySleepSummariesByDate?startDate={today}&endDate={today}')):
        return fetch([yesterday, today])
    return now_rows(today)


def fetch(days):
    first, last = min(days), max(days)
    return (sleep_rows(get(f'/sleep-service/sleep/dailySleepSummariesByDate?startDate={first}&endDate={last}'))
            + day_rows(get(f'/usersummary-service/v2/dailysummaries?startDate={first}&endDate={last}'))
            + weight_rows(get(f'/weight-service/weight/range/{first}/{last}'))
            + now_rows(last))
