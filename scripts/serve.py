#!/usr/bin/env python3
"""Local web server for Compass that tells the browser NOT to keep old copies of files.
Python's plain `http.server` lets Chrome cache JavaScript modules, so after an update you can get a mix of old and
new files and a page that looks broken. Use this instead:

    python3 scripts/serve.py            # http://localhost:8000
    python3 scripts/serve.py 8080       # another port
"""
import http.server, os, sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


http.server.ThreadingHTTPServer(('127.0.0.1', PORT), NoCache).serve_forever()
