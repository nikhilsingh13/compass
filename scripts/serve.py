#!/usr/bin/env python3
"""Local web server for Compass, plus the helper that talks to Garmin, Withings, mail, Ghostfolio and the local model.

    python3 scripts/serve.py            # http://localhost:8000
    python3 scripts/serve.py 8080       # another port

It tells the browser NOT to keep old copies of files (plain `http.server` lets Chrome mix old and new modules).
Only this computer can reach it. The helper lives in backend/ and answers under /api/.
"""
import http.server, json, os, posixpath, sqlite3, sys, threading, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'backend'))
import api, copies

PUBLIC = ('.', 'index.html', 'css', 'src', 'vendor', 'tests')      # what a browser may ask for
LOCAL = {'localhost', '127.0.0.1'}
SAVING = threading.Lock()          # one copy at a time


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')            # no other website may show Compass inside itself
        super().end_headers()

    def answer(self, status, value):
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def call_api(self, path):
        # Other websites must not reach your data: the header forces a browser check they fail, and the Host test stops DNS tricks.
        if self.headers.get('Host', '').rsplit(':', 1)[0] not in LOCAL or self.headers.get('X-Compass') != '1':
            return self.answer(403, {'error': 'not allowed'})
        if path == '/api/copy':
            return self.copy()
        body = None
        if self.command == 'POST':
            try:
                size = int(self.headers.get('Content-Length', 0))
                if not 0 < size <= 20000:
                    raise ValueError
                body = json.loads(self.rfile.read(size))
            except ValueError:
                return self.answer(400, {'error': 'bad request'})
        self.answer(*api.handle(self.command, path, body))

    def copy(self):        # the whole database, as the page has it: too big and not JSON, so not through api.py
        try:
            if self.command != 'POST':
                return self.answer(200, copies.status())
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= copies.MOST:
                return self.answer(400, {'error': 'bad request'})
            with SAVING:
                self.answer(200, copies.save(self.rfile.read(size)))
        except ValueError as e:
            self.answer(400, {'error': str(e)})
        except (OSError, sqlite3.Error) as e:
            self.answer(500, {'error': type(e).__name__})

    def do_GET(self):
        path = posixpath.normpath(urllib.parse.unquote(urllib.parse.urlsplit(self.path).path))
        if path.startswith('/api/'):
            return self.call_api(path)
        super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        return self.call_api(path) if path.startswith('/api/') else self.answer(404, {'error': 'unknown'})

    def send_head(self):        # used for GET and HEAD: only the app itself is served, never private or stray files, nor anything to a foreign address
        if self.headers.get('Host', '').rsplit(':', 1)[0] not in LOCAL:
            return self.send_error(403)
        file = self.translate_path(self.path)
        parts = os.path.relpath(file, ROOT).split(os.sep)
        inside = os.path.realpath(file).startswith(os.path.realpath(ROOT) + os.sep) or parts == ['.']      # no links that lead out of the folder
        if not inside or parts[0] not in PUBLIC or any(p.startswith('.') and p != '.' for p in parts):
            return self.send_error(404)
        return super().send_head()

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f'Compass: http://localhost:{port}   (Ctrl+C stops it)', flush=True)
    try:
        http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
