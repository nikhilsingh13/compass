#!/usr/bin/env python3
"""Tiny server for the browser tests. Serves the project folder and lets a test page
report its results: POST /__report?name=x writes the body to <outdir>/x.txt.
POST /__helper with {"/api/status": answer, ...} makes it pretend to be the helper (backend/).
Usage: python3 scripts/test-server.py [port] [outdir]"""
import http.server, json, os, sys, urllib.parse

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8001
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/compass-test-out'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(OUT, exist_ok=True)

PRETEND = {}

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def pretend(self):
        data = json.dumps(PRETEND[self.path]).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(data))); self.end_headers()
        self.wfile.write(data)
    def send_head(self):        # like serve.py: nothing private or hidden, and nothing to a foreign address
        parts = os.path.relpath(self.translate_path(self.path), ROOT).split(os.sep)
        if self.headers.get('Host', '').rsplit(':', 1)[0] not in ('localhost', '127.0.0.1') or parts[0] in ('private', 'data') or any(p.startswith('.') and p != '.' for p in parts):
            return self.send_error(404)
        return super().send_head()
    def do_GET(self): self.pretend() if self.path in PRETEND else super().do_GET()
    def do_POST(self):
        q = urllib.parse.urlparse(self.path); own = 'http://' + self.headers.get('Host', '')
        if own.rsplit(':', 1)[0] not in ('http://localhost', 'http://127.0.0.1') or self.headers.get('Origin', own) != own: self.send_error(403); return     # no other website
        if q.path == '/__helper':
            PRETEND.clear(); PRETEND.update(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
            self.send_response(204); self.end_headers(); return
        if self.path in PRETEND: self.rfile.read(int(self.headers.get('Content-Length', 0))); self.pretend(); return
        if q.path != '/__report': self.send_error(404); return
        name = ''.join(c for c in urllib.parse.parse_qs(q.query).get('name', ['report'])[0] if c.isalnum() or c in '-_')
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        with open(os.path.join(OUT, name + '.txt'), 'wb') as f: f.write(body)
        self.send_response(204); self.end_headers()
    def log_message(self, *a): pass

http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
