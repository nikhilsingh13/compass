#!/usr/bin/env python3
"""Tests for the helper (backend/ and scripts/serve.py). No real accounts: every outside service is pretended."""
import datetime as dt, http.client, json, os, pathlib, stat, sys, tempfile, threading, time, unittest
from unittest import mock

ROOT = pathlib.Path(__file__).resolve().parent.parent
os.environ['COMPASS_CONFIG'] = tempfile.mkdtemp()
os.environ['COMPASS_COPIES'] = tempfile.mkdtemp()
sys.path[:0] = [str(ROOT / 'backend'), str(ROOT / 'scripts')]
import api, copies, garmin, ghostfolio, mail, place, serve, setup, store, suggest, web, withings

NOW = dt.datetime(2026, 12, 22, 9, tzinfo=dt.timezone.utc)


def message(n, sender='Ann <ann@example.org>', to='me@example.org', subject='Hello', days=1, flags='', extra=''):
    date = (NOW - dt.timedelta(days=days)).strftime('%a, %d %b %Y %H:%M:%S +0000')
    return mail.parse(flags, f'From: {sender}\r\nTo: {to}\r\nSubject: {subject}\r\nDate: {date}\r\nMessage-ID: <{n}@x>\r\n{extra}\r\n'.encode())


class Sources(unittest.TestCase):
    def test_long_mail_header(self):
        start = time.monotonic()
        m = mail.parse('', b'From: ' + b'"' * 40000 + b'\r\n ' + b'"' * 40000 + b' <a@b.example>\r\nSubject: Hello\r\n there\r\nTo: Ann <ann@c.example>\r\n\r\n')
        self.assertLess(time.monotonic() - start, 2); self.assertEqual((m['subject'], m['to_addr']), ('Hello there', 'ann@c.example'))

    def test_garmin_numbers(self):
        nights = [{'calendarDate': 'd', 'sleepTimeSeconds': 16200, 'sleepScores': {'overall': {'value': 41}}}, {'calendarDate': 'e', 'sleepTimeSeconds': None, 'sleepScores': None}]
        self.assertEqual([(r['date'], r['value']) for r in garmin.sleep_rows(nights)], [('d', 4.5), ('d', 41)])
        night = {'calendarDate': 'd', 'sleepTimeSeconds': 25200, 'sleepStartTimestampLocal': 1767223800000, 'sleepEndTimestampLocal': 1767249900000, 'deepSleepSeconds': 5400,
                 'remSleepSeconds': 6000, 'avgSleepStress': 18.0, 'averageSpO2Value': None, 'averageRespirationValue': 14.0}
        self.assertEqual({r['metric']: r['value'] for r in garmin.sleep_rows([night])},
                         {'sleep.hours': 7.0, 'sleep.start': 1410, 'sleep.end': 405, 'sleep.deep': 90, 'sleep.rem': 100, 'sleep.stress': 18.0, 'breathing': 14.0})
        days = {'data': [{'calendarDate': 'd', 'movement': {'steps': {'value': 0}}, 'heartRate': {'restingValue': 55}}, {'calendarDate': 'e', 'movement': None}]}
        self.assertEqual([r['value'] for r in garmin.day_rows(days)], [0, 55])
        weights = {'dailyWeightSummaries': [{'summaryDate': 'd', 'latestWeight': {'weight': 80.44}}, {'summaryDate': 'e', 'latestWeight': {'weight': 80440}}, {'summaryDate': 'f', 'latestWeight': None}]}
        self.assertEqual([r['value'] for r in garmin.weight_rows(weights)], [80.4, 80.4])
        self.assertEqual(garmin.sleep_rows(None) + garmin.day_rows(None) + garmin.weight_rows(None), [])

    def test_garmin_during_the_day(self):
        day = {'totalSteps': 10, 'wellnessDistanceMeters': 1234, 'floorsAscended': 3.2, 'bodyBatteryMostRecentValue': 0, 'averageStressLevel': -1, 'lastSyncTimestampGMT': '2026-01-01T01:00:00.5'}
        with mock.patch('garmin.get', return_value=day):
            self.assertEqual({r['metric']: r['value'] for r in garmin.now_rows('d')}, {'steps': 10, 'distance': 1.2, 'floors': 3, 'body.now': 0, 'synced': 1767229200})

    def test_garmin_token_and_requests(self):
        store.save('garmin', {'key': 'K'}); calls = []

        def server(url, **k):
            calls.append((url.split('garmin.com')[1].split('?')[0], k.get('auth') or k.get('token')))
            if k.get('text'):
                return f'a.b.{len(calls)}\n'
            if refuse and k['token'] == refuse.pop():
                raise web.HttpError(401)
            return {'bodyBatteryAtWakeTime': 62} if 'usersummary/daily' in url else None
        refuse = []
        with mock.patch('web.request', side_effect=server):
            self.assertEqual(garmin.fetch(['2026-12-25', '2026-12-26']), [{'date': '2026-12-26', 'metric': 'body.battery', 'value': 62}])
            self.assertEqual((len(calls), calls[0][1], calls[1][1]), (5, 'ApiKey K', 'a.b.1'))
            calls.clear(); garmin.fetch(['2026-12-26']); self.assertEqual(len(calls), 4)              # the token is kept
            calls.clear(); refuse.append('a.b.1'); garmin.fetch(['2026-12-26']); self.assertEqual(len(calls), 6)   # refused once: one new token
        self.assertEqual(stat.S_IMODE((store.CONFIG / 'garmin.json').stat().st_mode), 0o600)
        with mock.patch('web.request', side_effect=web.HttpError(401)), self.assertRaisesRegex(RuntimeError, 'did not accept'):
            garmin.new_token('K')
        with mock.patch('web.request', return_value='<html>'), self.assertRaisesRegex(RuntimeError, 'not a token'):
            garmin.new_token('K')
        store.forget('garmin'); store.forget('garmin-token')

    def test_withings(self):
        noon = int(dt.datetime(2026, 12, 22, 12).timestamp())
        self.assertEqual(withings.scale_rows([{'date': noon, 'measures': [{'type': 1, 'value': 80440, 'unit': -3}, {'type': 6, 'value': 2012, 'unit': -2}, {'type': 5, 'value': 1, 'unit': 0}]}]),
                         [{'date': '2026-12-22', 'metric': 'weight.kg', 'value': 80.4}, {'date': '2026-12-22', 'metric': 'body.fat', 'value': 20.1}])
        rows = withings.sleep_rows([{'date': 'd', 'data': {'total_sleep_time': 1800, 'sleep_score': 5}}, {'date': 'd', 'data': {'total_sleep_time': 25200, 'sleep_score': 80}}])
        self.assertEqual([r['value'] for r in rows], [7.0, 80])
        with mock.patch('web.request', return_value={'status': 401, 'error': 'bad token'}), self.assertRaisesRegex(RuntimeError, '401'):
            withings.call('measure', {})

    def test_withings_answer_is_caught(self):
        c = {'client_id': 'i', 'client_secret': 's', 'redirect_uri': setup.CALLBACK, 'state': 'S'}
        done = threading.Thread(target=setup.catch_answer, args=(c, 8093))
        def get(path):
            for _ in range(50):
                try:
                    h = http.client.HTTPConnection('127.0.0.1', 8093, timeout=5); h.request('GET', path); r = h.getresponse(); text = r.read().decode(); h.close()
                    return r.status, text
                except ConnectionRefusedError:
                    time.sleep(.05)
        answer = {'status': 0, 'body': {'access_token': 'a', 'refresh_token': 'r', 'expires_in': 9999}}
        with mock.patch('web.request', return_value=answer) as asked, mock.patch('builtins.print'):
            done.start()
            self.assertEqual(get('/?code=1&state=evil')[0], 404)
            self.assertIn('is connected', get('/?code=1&state=S')[1]); done.join(5)
        self.assertEqual((asked.call_count, withings.configured()), (1, True))
        store.forget('withings')

    def test_withings_saves_rotated_token_and_checks_state(self):
        answer = {'status': 0, 'body': {'access_token': 'A', 'refresh_token': 'R2', 'expires_in': 10800}}
        c = {'client_id': 'i', 'client_secret': 's', 'redirect_uri': 'http://localhost/cb', 'state': 'good'}
        with self.assertRaises(RuntimeError):
            withings.finish_setup(dict(c), 'http://localhost/cb?code=1&state=evil')
        with mock.patch('web.request', return_value=answer):
            withings.finish_setup(c, 'http://localhost/cb?code=1&state=good')
        self.assertEqual(store.load('withings')['refresh_token'], 'R2')
        self.assertEqual(stat.S_IMODE((store.CONFIG / 'withings.json').stat().st_mode), 0o600)
        store.forget('withings')

    def test_ghostfolio(self):
        c = {'url': 'http://x', 'token': 't', 'currency': 'EUR'}
        for perf, want in (({'currentNetWorth': 0, 'currentValueInBaseCurrency': 5}, 0), ({'currentValueInBaseCurrency': 5}, 5)):
            with mock.patch('web.request', side_effect=[{'authToken': 'j'}, {'performance': perf}]):
                self.assertEqual(ghostfolio.fetch(c), {'value': want, 'currency': 'EUR'})


class Place(unittest.TestCase):
    def test_labels(self):
        for address, want in (({'suburb': 'Old Town', 'city': 'Exampleton'}, 'Old Town, Exampleton'), ({'city': 'Exampleton'}, 'Exampleton'), ({'village': 'X', 'municipality': 'X'}, 'X'), ({'country': 'Norway'}, 'Norway'), ({}, None)):
            self.assertEqual(place.label({'address': address}), want)
        self.assertIsNone(place.label({'error': 'Unable to geocode'}))

    def test_asks_little(self):
        store.save('cache-place', []); place._last[0] = 0
        with mock.patch('web.request', return_value={'address': {'suburb': 'A', 'city': 'B'}}) as asked, mock.patch('time.sleep') as slept:
            self.assertEqual([place.name(10.12345, 20.5), place.name(10.1236, 20.5002)], ['A, B'] * 2)      # 60 m further: already known
            self.assertEqual(asked.call_count, 1)
            self.assertIn('lat=10.123&lon=20.5&', asked.call_args[0][0])                                      # rounded before it is sent
            place.name(10.2, 20.5)
            self.assertEqual(asked.call_count, 2); self.assertGreater(slept.call_args[0][0], 0.9)            # and never twice in a second
            store.save('place', {'url': 'https://other.example/reverse'}); place.name(11, 20.5); store.forget('place')
            self.assertTrue(asked.call_args[0][0].startswith('https://other.example/reverse?'))


class Mail(unittest.TestCase):
    def digest(self, inbox, sent=(), choose=lambda lines: None):
        return mail.digest(list(inbox), list(sent), 'me@example.org', NOW, choose)

    def test_reply_list(self):
        inbox = [message(1), message(2, flags='\\Answered'), message(3, extra='List-Unsubscribe: <x>\r\n'), message(4, sender='noreply@shop.example'),
                 message(5, days=9), message(6, sender='me@example.org'), message(7, subject='=?utf-8?b?SGVqIMOl?=')]
        d = self.digest(inbox, [message(90, to='ann@example.org', days=0, extra='In-Reply-To: <1@x>\r\n')])
        self.assertEqual([m['subject'] for m in d['reply']], ['Hej å'])

    def test_model_only_picks_numbers(self):
        inbox = [message(n, subject=f's{n}', days=n / 10) for n in range(1, 6)]
        self.assertEqual([m['subject'] for m in self.digest(inbox, choose=lambda x: [4, 0])['reply']], ['s5', 's1'])
        self.assertEqual([m['subject'] for m in self.digest(inbox)['reply']], ['s1', 's2', 's3'])
        with mock.patch('suggest.ask', return_value={'numbers': [2, 2, 99, 0, -1]}):
            self.assertEqual(suggest.choose(['a', 'b']), [1])

    def test_waiting(self):
        sent = [message(1, to='Bo <bo@example.org>', days=4), message(2, to='cy@example.org', days=4), message(3, to='di@example.org', days=1), message(4, to='me@example.org', days=4)]
        self.assertEqual([m['who'] for m in self.digest([message(9, extra='References: <2@x>\r\n')], sent)['waiting']], ['Bo'])

    def test_ignored(self):
        shop = [message(n, sender='Shop <news@shop.example>', extra='List-Id: <x>\r\n') for n in range(3)]
        other = [message(n + 10, sender='Club <c@club.example>', extra='List-Id: <x>\r\n', flags='\\Seen' if n == 0 else '') for n in range(3)]
        self.assertEqual(self.digest(shop + other)['ignored'], [{'who': 'Shop', 'count': 3}])

    def test_read_only_and_headers_only(self):
        box = mock.Mock()
        box.select.return_value = ('OK', []); box.search.return_value = ('OK', [b'1'])
        box.fetch.return_value = ('OK', [(b'1 (BODY[HEADER] {9}', b'From: a@example.org\r\nDate: Mon, 21 Dec 2026 09:00:00 +0000\r\n\r\n'), b' FLAGS (\\Seen))'])
        self.assertTrue(mail.read_box(box, 'INBOX', 30)[0]['seen'])
        for date in ('Fri, 31 Dec 9999 23:59:59 -0500', 'Mon, 21 Dec 2099 09:00:00 +0000'):      # tricks: ignored, and nothing breaks
            box.fetch.return_value = ('OK', [(b'1 (FLAGS () BODY[HEADER] {9}', b'From: a@example.org\r\nDate: ' + date.encode() + b'\r\n\r\n'), b')'])
            self.assertEqual(mail.read_box(box, 'INBOX', 30), [])
        box.select.assert_called_with('INBOX', readonly=True)
        self.assertIn('BODY.PEEK[HEADER.FIELDS', box.fetch.call_args[0][1])


class Cache(unittest.TestCase):
    def test_errors_are_remembered(self):
        make = mock.Mock(side_effect=RuntimeError('nope'))
        self.assertEqual([api.cached('t', 60, make), api.cached('t', 60, make)], [(None, 'nope')] * 2)
        self.assertEqual(make.call_count, 1)

    def test_waiting_times(self):
        for error, wait in ((web.HttpError(429), 3600), (web.HttpError(500), 600)):
            api._cache.pop('w', None); api.cached('w', 5, mock.Mock(side_effect=error))
            self.assertAlmostEqual(api._cache['w'][0] - time.time(), wait, delta=5)

    def test_only_new_days_are_fetched_again(self):
        src = mock.Mock(spec=['fetch']); src.fetch.side_effect = lambda days: [{'date': d, 'metric': 'steps', 'value': len(days)} for d in days]
        with mock.patch.dict(api.DEVICES, {'fake': src}):
            self.assertEqual(len(api.device_rows('fake')), 14)
            rows = api.device_rows('fake')
        self.assertEqual([len(c[0][0]) for c in src.fetch.call_args_list], [14, 2])
        self.assertAlmostEqual(api.metrics()['at']['fake'], time.time(), delta=5)
        self.assertEqual((len(rows), sorted({r['value'] for r in rows})), (14, [2, 14]))


    def test_garmin_is_asked_little(self):
        asked, night = [], []

        def get(path):
            asked.append(path.split('?')[0].split('/')[-1])
            return night if 'Sleep' in path else {'totalSteps': 5, 'restingHeartRate': 60, 'bodyBatteryAtWakeTime': 70} if 'usersummary/daily' in path else None
        store.forget('cache-garmin')
        with mock.patch('garmin.get', side_effect=get):
            counts = []
            for step in range(5):                  # a new day; still no sleep; the night arrives; two quiet hours
                if step == 2:
                    night.append({'calendarDate': str(dt.date.today()), 'sleepTimeSeconds': 25200})
                asked.clear(); rows = api.device_rows('garmin'); counts.append(len(asked))
        self.assertEqual(counts, [4, 2, 5, 1, 1])
        self.assertEqual({r['metric']: r['value'] for r in rows}, {'sleep.hours': 7.0, 'steps': 5, 'hr.resting': 60, 'body.battery': 70})
        store.forget('cache-garmin')


class Database(unittest.TestCase):
    def test_moods_move_to_the_journal(self):
        import re, sqlite3
        source = (ROOT / 'src/db/db-worker.js').read_text()
        steps = re.findall(r'^  `(.*?)`,$', source[source.index('const MIGRATIONS'):source.index('// How each table maps')], re.S | re.M)
        db = sqlite3.connect(':memory:')
        for s in steps[:4]:
            db.executescript(s)
        db.executemany('INSERT INTO days (date, sleep, mood, note, updated_at, deleted) VALUES (?,?,?,?,?,?)',
                       [('2026-01-01', 7, 2, 'rainy', 1767261600500, 0), ('2026-01-02', 8, None, None, 1, 0), ('2026-01-03', None, 4, None, 1767441600000, 1)])
        db.executescript(steps[4])
        self.assertEqual(db.execute('SELECT id, at, date, mood, note, battery FROM journal').fetchall(), [('day-2026-01-01', '2026-01-01T10:00:00.500Z', '2026-01-01', 2, 'rainy', None)])
        self.assertEqual(db.execute('SELECT count(*) FROM days').fetchone()[0], 3)
        db.close()


def database(tasks, journal=0):
    """A small Compass database as bytes, made with the real migrations."""
    import re, sqlite3
    source = (ROOT / 'src/db/db-worker.js').read_text()
    steps = re.findall(r'^  `(.*?)`,$', source[source.index('const MIGRATIONS'):source.index('// How each table maps')], re.S | re.M)
    path = pathlib.Path(tempfile.mkdtemp()) / 'x.sqlite3'; db = sqlite3.connect(path)
    for s in steps:
        db.executescript(s)
    db.executemany('INSERT INTO tasks (id, title, updated_at, at, minutes, due) VALUES (?,?,1,?,?,?)', [(f't{i}', f'Task {i}', '14:00', 30, '2026-01-02') for i in range(tasks)])
    db.executemany("INSERT INTO journal (id, at, date, note, updated_at) VALUES (?, '2026-01-01T10:00:00Z', '2026-01-01', 'words', 1)", [(f'j{i}',) for i in range(journal)])
    db.execute("INSERT INTO tasks (id, title, updated_at, deleted) VALUES ('gone', 'Gone', 1, 1)")
    db.commit(); db.close()
    return path.read_bytes()


class Copies(unittest.TestCase):
    def setUp(self):
        self.folder = pathlib.Path(tempfile.mkdtemp()) / 'copies'
        p = mock.patch('copies.FOLDER', self.folder); p.start(); self.addCleanup(p.stop)

    def names(self, sub): return sorted(p.stem for p in (self.folder / sub).glob('*'))

    def test_days_and_months(self):
        for day in range(1, 11):
            got = copies.save(database(20 + day, 3), dt.datetime(2026, 1, 25) + dt.timedelta(days=day))
        self.assertEqual((got['tasks'], got['journal'], got['days']), (30, 3, 7))
        self.assertEqual(self.names('days'), ['2026-01-29', '2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04'])
        self.assertEqual((self.names('months'), self.names('before')), (['2026-01', '2026-02'], []))
        self.assertEqual({stat.S_IMODE(p.stat().st_mode) for p in self.folder.rglob('*.sqlite3')} | {stat.S_IMODE(self.folder.stat().st_mode)}, {0o600, 0o700})

    def test_a_good_copy_is_never_lost(self):
        copies.save(database(50, 20), dt.datetime(2026, 1, 1, 9))
        for bad in (b'', b'hello', copies.MAGIC + b'x' * 5000, database(50, 20)[:9000], database(0)):
            with self.assertRaises(ValueError):
                copies.save(bad, dt.datetime(2026, 1, 1, 10))
        self.assertEqual(copies.status()['tasks'], 50)
        copies.save(database(50, 2), dt.datetime(2026, 1, 1, 11))                 # the journal shrank a lot: both stay
        self.assertEqual((copies.status()['journal'], copies.count(self.folder / 'before' / '2026-01-01-110000.sqlite3')['journal']), (2, 20))
        self.assertEqual([p.name for p in self.folder.rglob('.new-*')], [])

    def test_a_copy_can_be_loaded_again(self):
        copies.save(database(2, 1), dt.datetime(2026, 1, 1))
        with mock.patch('builtins.print'):
            copies.main(['2026-01-01'])
        d = json.loads((self.folder / 'load-2026-01-01.json').read_text())
        self.assertEqual(([t['id'] for t in d['tasks']], d['tasks'][0]['at'], d['journal'][0]['note']), (['t0', 't1'], '14:00', 'words'))


class Redirects(unittest.TestCase):
    def test_a_login_does_not_follow_to_another_server(self):
        seen = []
        class H(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                seen.append((self.server.server_port, self.path, self.headers.get('Authorization')))
                to = {'/same': '/end', '/other': f'http://127.0.0.1:{b.server_port}/end'}.get(self.path)
                self.send_response(302 if to else 200); self.send_header('Location', to or ''); self.send_header('Content-Length', '2'); self.end_headers(); self.wfile.write(b'{}')
            def log_message(self, *a): pass
        a, b = (http.server.ThreadingHTTPServer(('127.0.0.1', 0), H) for _ in range(2))
        for s in (a, b): threading.Thread(target=s.serve_forever, daemon=True).start()
        try:
            self.assertEqual(web.request(f'http://127.0.0.1:{a.server_port}/same', token='T'), {})
            with self.assertRaises(web.HttpError):
                web.request(f'http://127.0.0.1:{a.server_port}/other', token='T')
        finally:
            for s in (a, b): s.shutdown(); s.server_close()
        self.assertFalse([x for x in seen if x[0] == b.server_port])


class Newer(unittest.TestCase):
    def test_kept_days_are_read_again_when_a_source_brings_more(self):
        today = dt.date.today()
        store.save('cache-withings', {'days': [str(today - dt.timedelta(days=n)) for n in range(14)], 'rows': []})
        with mock.patch('withings.fetch', return_value=[]) as fetch:
            api.device_rows('withings'); api.device_rows('withings')
        self.assertEqual([len(c[0][0]) for c in fetch.call_args_list], [14, 2])
        store.forget('cache-withings')


class Server(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = serve.http.server.ThreadingHTTPServer(('127.0.0.1', 0), serve.Handler)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown(); cls.srv.server_close()

    def get(self, path, method='GET', body=None, **headers):
        c = http.client.HTTPConnection('127.0.0.1', self.srv.server_port, timeout=10)
        c.request(method, path, body, {k.replace('_', '-'): v for k, v in headers.items()})
        r = c.getresponse(); data = r.read(); c.close()
        return r.status, data

    def test_private_files_are_not_served(self):
        for p in ('/README.md', '/CHANGELOG.md', '/scripts/serve.py', '/backend/api.py', '/backup.zip', '/private/', '/private/forbidden-words.txt', '/%70rivate/forbidden-words.txt', '/css/../private/forbidden-words.txt', '//private/forbidden-words.txt', '/.git/config', '/data/x'):
            for m in ('GET', 'HEAD'):
                self.assertEqual(self.get(p, m)[0], 404, (m, p))
        self.assertEqual(self.get('/index.html')[0], 200)
        self.assertEqual(self.get('/index.html', Host='evil.example')[0], 403)
        self.assertEqual(self.get('/')[0], 200)

    def test_api_is_guarded(self):
        self.assertEqual(self.get('/api/mail')[0], 403)
        self.assertEqual(self.get('/api/mail', X_Compass='1', Host='evil.example')[0], 403)
        self.assertEqual(self.get('/api/nothing', X_Compass='1')[0], 404)

    def test_copy_only_from_compass_itself(self):
        data = database(3)
        for h in ({}, {'X_Compass': '1', 'Host': 'evil.example'}):
            self.assertEqual(self.get('/api/copy', 'POST', data, **h)[0], 403)
            self.assertEqual(self.get('/api/copy', **h)[0], 403)
        with mock.patch('copies.FOLDER', pathlib.Path(tempfile.mkdtemp())):
            self.assertEqual(self.get('/api/copy', 'POST', b'nonsense', X_Compass='1')[0], 400)
            self.assertEqual(json.loads(self.get('/api/copy', 'POST', data, X_Compass='1')[1])['tasks'], 3)
            self.assertEqual(json.loads(self.get('/api/copy', X_Compass='1')[1])['tasks'], 3)

    def test_status_and_model(self):
        with mock.patch('suggest.model', return_value=None):
            s = json.loads(self.get('/api/status', X_Compass='1')[1])
        self.assertEqual((s['helper'], s['model'], set(s['sources'].values())), (1, None, {False}))
        post = lambda path, body: self.get(path, 'POST', json.dumps(body), X_Compass='1')
        with mock.patch('suggest.ask', return_value={'tasks': [{'title': ' call_the bank. ', 'when': 'today'}, {'title': 'Call the bank', 'when': 'later'}, {'title': '', 'when': 'today'}]}):
            self.assertEqual(json.loads(post('/api/plan', {'text': 'x'})[1])['tasks'], [{'title': 'Call the bank', 'when': 'today'}])
        with mock.patch('suggest.ask', side_effect=RuntimeError('off')):
            self.assertIsNone(json.loads(post('/api/plan', {'text': 'x'})[1])['tasks'])
        def answers(system, *_):
            return {suggest.ENERGY: {'energy': energy, 'minutes': 500}, suggest.LIGHT: {'number': number}, suggest.STEP: {'first_step': 'open it.'}, suggest.LINE: {'text': 'You fixed the leaky faucet.'}}[system]
        for energy, number, facts, want in (('low', 2, 'Slept 4 hours', ('low', 60, 1)), ('low', 9, 'Slept 5 hours', ('low', 60, 0)), ('good', 2, 'Slept 8 hours', ('good', 60, 0)), ('low', 2, '', (None, None, 0))):
            api._cache.clear()
            with mock.patch('suggest.ask', side_effect=answers):
                got = json.loads(post('/api/advice', {'titles': ['a', 'b'], 'facts': facts})[1])['advice']
            self.assertEqual(got, {'energy': want[0], 'minutes': want[1], 'pick': want[2], 'line': f'You slept about {dict(zip("458", ("four", "five", "eight")))[facts[6]]} hours. Take sixty minutes and make a start.' if facts else 'First step: Open it.'})
        with mock.patch('suggest.ask', return_value={'topics': [' money<b> ', 'Home']}):
            self.assertEqual(json.loads(post('/api/topics', {'text': 'x', 'known': ['Money b']})[1]), {'topics': ['Money b']})
        with mock.patch('suggest.ask', return_value={'topics': ['one two three four']}):
            self.assertEqual(json.loads(post('/api/topics', {'text': 'x', 'known': []})[1]), {'topics': []})
        for bad in ({'text': ' ', 'known': []}, {'text': 'x' * 2001, 'known': []}, {'text': 'x'}, {'text': 'x', 'known': [1]}):
            self.assertEqual(post('/api/topics', bad)[0], 400, bad)
        with mock.patch('place.name', return_value='A, B'):
            self.assertEqual(json.loads(post('/api/place', {'lat': 1, 'lon': 2.5})[1]), {'name': 'A, B', 'error': None})
        for path, bad in (('/api/place', {'lat': 91, 'lon': 0}), ('/api/place', {'lat': True, 'lon': 0}), ('/api/place', {'lat': '1', 'lon': 0}), ('/api/plan', []), ('/api/plan', {'text': ' '}), ('/api/plan', {'text': 'x' * 7000}), ('/api/advice', {'titles': [], 'facts': ''}), ('/api/advice', {'titles': [5], 'facts': ''}), ('/api/advice', {'titles': ['a']})):
            self.assertEqual(post(path, bad)[0], 400, bad)
        self.assertEqual(self.get('/api/plan', 'POST', 'nonsense', X_Compass='1')[0], 400)

    def test_the_model_cannot_add_details(self):
        self.assertEqual([suggest.night(f) for f in ('Slept 7.4 hours. Sleep score 70 of 100', 'Slept 8 hours', 'They say: tired', 'Slept 1 hours. Sleep score 0 of 100')],
                         ['about seven and a half hours, a fair night', 'about eight hours', '', 'about one hour, a poor night'])
        self.assertEqual([suggest.words_for(n) for n in (10, 25, 60)], ['ten', 'twenty-five', 'sixty'])
        facts, good = 'Slept 8 hours', 'You slept about eight hours. Take thirty minutes and start fixing things in the house.'
        bad = 'You slept about eight hours. Take thirty minutes and fix the leaky faucet.'
        for answers, want in (([bad, good], good), ([bad, bad], 'You slept about eight hours. Take thirty minutes and make a start.'), ([good.replace('eight', 'nine')] * 2, 'You slept about eight hours. Take thirty minutes and make a start.')):
            with mock.patch('suggest.ask', side_effect=[{'text': a} for a in answers]):
                self.assertEqual(suggest.opening('Fix pending things in the house', facts, 30), want)


if __name__ == '__main__':
    unittest.main()
