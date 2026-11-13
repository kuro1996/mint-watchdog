"""Read-only HTTP API (stdlib http.server — no framework needed).

Endpoints:
- GET /health  -> {"status": "ok", "report_only": true}
- GET /leads   -> leads with latest score
- GET /scores  -> alias of /leads for now (dashboard convenience)

Any other method -> 405. Any other path -> 404. There are deliberately
no POST/PUT/DELETE routes and no endpoint that signs, sends, or spends
anything. Report-only by design.

Usage:
    python3 server/api.py [--db PATH] [--port 8000]
"""

import argparse
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from server.store.db import init_db, list_leads  # noqa: E402

DEFAULT_DB = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "store",
    "mintwatch.db",
)


def make_handler(db_path):
    class Handler(BaseHTTPRequestHandler):
        def _json(self, code, payload):
            body = json.dumps(payload).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):
            if self.path == "/health":
                self._json(200, {"status": "ok", "report_only": True})
            elif self.path in ("/leads", "/scores"):
                conn = init_db(db_path)
                try:
                    self._json(200, {"leads": list_leads(conn)})
                finally:
                    conn.close()
            else:
                self._json(404, {"error": "not found"})

        # No POST/PUT/DELETE/PATCH by design: anything else is 405.
        def _not_allowed(self):
            self._json(405, {"error": "method not allowed (read-only API)"})

        do_POST = _not_allowed
        do_PUT = _not_allowed
        do_DELETE = _not_allowed
        do_PATCH = _not_allowed

        def log_message(self, *args):  # keep stdout quiet
            pass

    return Handler


def main(argv=None):
    parser = argparse.ArgumentParser(description="Mint Watchdog read-only API")
    parser.add_argument("--db", default=DEFAULT_DB, help="SQLite path")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(args.db))
    print("Mint Watchdog read-only API on http://127.0.0.1:%d" % args.port)
    print("Endpoints: GET /health, GET /leads, GET /scores (no writes, no wallet)")
    server.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
