#!/usr/bin/env python3
"""Tiny server for the browser tests. Serves the project folder and lets a test page
report its results: POST /__report?name=x writes the body to <outdir>/x.txt.
Usage: python3 scripts/test-server.py [port] [outdir]"""
import http.server, os, sys, urllib.parse

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8001
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/compass-test-out'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(OUT, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def do_POST(self):
        q = urllib.parse.urlparse(self.path)
        if q.path != '/__report': self.send_error(404); return
        name = ''.join(c for c in urllib.parse.parse_qs(q.query).get('name', ['report'])[0] if c.isalnum() or c in '-_')
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        with open(os.path.join(OUT, name + '.txt'), 'wb') as f: f.write(body)
        self.send_response(204); self.end_headers()
    def log_message(self, *a): pass

http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
