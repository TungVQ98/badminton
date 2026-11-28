"""Isolated SQLite and publisher checks for main.py."""
import importlib.util
import json
import sqlite3
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

mode, source, sandbox = sys.argv[1:]
sandbox = Path(sandbox)
spec = importlib.util.spec_from_file_location("qa_main", source)
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)
database = sandbox / "publisher.sqlite3"
key = sandbox / "synthetic-key.txt"
first = b'{"players":[],"matches":[],"rounds":[]}'
latest = b'{"players":[{"name":"QA"}],"matches":[],"rounds":[]}'

if mode == "write":
    publisher = app.Publisher(database, key, None)
    publisher.enqueue(first)
    publisher.enqueue(latest)
    print("Queued revisions 1 and 2.")
elif mode == "read":
    publisher = app.Publisher(database, key, None)
    with sqlite3.connect(database) as conn:
        assert conn.execute("SELECT revision FROM snapshot").fetchone() == (2,)
    assert publisher.snapshot() == latest
    assert publisher.status()["state"] == "pending"
    print("A separate Python process read revision 2, latest snapshot and pending state.")
elif mode == "retry":
    received = []

    class Stub(BaseHTTPRequestHandler):
        def do_PUT(self):
            received.append(self.rfile.read(int(self.headers["Content-Length"])))
            self.send_response(503 if len(received) == 1 else 204)
            self.end_headers()

        def log_message(self, *_args):
            pass

    key.write_text("qa-fixture", encoding="utf-8")
    with ThreadingHTTPServer(("127.0.0.1", 0), Stub) as endpoint:
        server_thread = threading.Thread(target=endpoint.serve_forever)
        server_thread.start()
        try:
            publisher = app.Publisher(database, key, f"http://127.0.0.1:{endpoint.server_port}/api/live")
            publisher.enqueue(latest)
            threading.Thread(target=publisher.run, daemon=True).start()
            saw_pending = False
            deadline = time.monotonic() + 10
            while time.monotonic() < deadline:
                status = publisher.status()
                if status["state"] == "pending" and "503" in status["error"]:
                    saw_pending = True
                if status["state"] == "sent":
                    break
                time.sleep(0.05)
            assert saw_pending, json.dumps(status)
            assert status == {"state": "sent", "error": ""}, json.dumps(status)
            assert received == [latest, latest], received
        finally:
            endpoint.shutdown()
            server_thread.join()
    print("Observed pending after 503, then automatic retry succeeded with the original snapshot.")
else:
    raise ValueError(mode)
