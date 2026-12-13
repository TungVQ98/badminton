"""Run the tournament console and its persistent live publisher."""
import argparse
import base64
import hashlib
import hmac
import json
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.request
import uuid
import webbrowser
from contextlib import contextmanager
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html"
KEY = ROOT / "Ma-dong-bo-giai-cau-long.txt"
DATABASE = ROOT / "giai-cau-long-live.sqlite3"
LIVE = "https://vq-badminton.tungnove1998.chatgpt.site/api/live"
LIMIT = 2250000


class Publisher:
    def __init__(self, database, key_file, destination):
        self.database = database
        self.key_file = key_file
        self.destination = destination
        self.wake = threading.Event()
        with self.connect() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS snapshot
                (id INTEGER PRIMARY KEY CHECK(id = 1), revision INTEGER NOT NULL,
                 body BLOB NOT NULL, sent INTEGER NOT NULL, error TEXT NOT NULL)""")

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.database)
        try:
            with db:
                yield db
        finally:
            db.close()

    def enqueue(self, body):
        with self.connect() as db:
            db.execute("""INSERT INTO snapshot VALUES (1, 1, ?, 0, '')
                ON CONFLICT(id) DO UPDATE SET revision = revision + 1,
                body = excluded.body, sent = 0, error = ''""", (body,))
        self.wake.set()

    def status(self):
        with self.connect() as db:
            row = db.execute("SELECT sent, error FROM snapshot WHERE id = 1").fetchone()
        return {"state": "idle" if not row else "sent" if row[0] else "pending",
                "error": row[1] if row else ""}

    def snapshot(self):
        with self.connect() as db:
            row = db.execute("SELECT body FROM snapshot WHERE id = 1").fetchone()
        return row[0] if row else b"null"

    def run(self):
        while True:
            self.wake.clear()
            with self.connect() as db:
                job = db.execute("SELECT revision, body FROM snapshot WHERE sent = 0").fetchone()
            if not job:
                self.wake.wait()
                continue
            revision, body = job
            error = ""
            try:
                secret = self.key_file.read_text(encoding="utf-8-sig").strip()
                request = urllib.request.Request(self.destination, data=body, method="PUT",
                    headers={"Authorization": "Bearer " + secret, "Content-Type": "application/json",
                             "User-Agent": "Badminton-Live/1.0"})
                with urllib.request.urlopen(request, timeout=10):
                    pass
            except FileNotFoundError:
                error = "Thiếu tệp mã đồng bộ."
            except urllib.error.HTTPError as exc:
                error = f"Máy chủ trả lỗi {exc.code}. Đang thử lại."
            except (OSError, ValueError):
                error = "Chưa kết nối được. Đang thử lại."
            with self.connect() as db:
                db.execute("UPDATE snapshot SET sent = ?, error = ? WHERE revision = ?",
                           (int(not error), error, revision))
            if error:
                self.wake.wait(3)


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(text: str) -> bytes:
    pad = "=" * ((4 - len(text) % 4) % 4)
    return base64.urlsafe_b64decode(text + pad)


def _verify_pbkdf2(password: str, stored: str) -> bool:
    try:
        scheme, iters_s, salt_hex, hash_hex = stored.split("$")
        if scheme != "pbkdf2":
            return False
        derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iters_s))
        return hmac.compare_digest(derived.hex(), hash_hex)
    except (ValueError, TypeError):
        return False


class LocalAuth:
    ACCESS_TTL = 15 * 60
    REFRESH_TTL = 7 * 24 * 60 * 60
    SEED_USER = (
        "btc-admin-01",
        "btcvqbadminton",
        "pbkdf2$50000$bc5464dfdb9586e5c4cee00a7408f105$764d725570e9785380e6ca57eb6111017a70d98d8c2f285f9dd6dc32c8b94072",
        "admin",
        1795876127,
    )

    def __init__(self, publisher):
        self.publisher = publisher
        self.secret = secrets.token_bytes(32)
        with publisher.connect() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS users
                (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL,
                 password_hash TEXT NOT NULL, role TEXT NOT NULL, created_at INTEGER NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS refresh_tokens
                (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, username TEXT NOT NULL,
                 role TEXT NOT NULL, expires_at INTEGER NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS jwt_blacklist
                (jti TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS tournaments
                (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER NOT NULL, updated_by TEXT NOT NULL)""")
            db.execute("INSERT OR IGNORE INTO users VALUES (?, ?, ?, ?, ?)", self.SEED_USER)

    def sign_jwt(self, user):
        now = int(time.time())
        payload = {
            "sub": user["id"],
            "username": user["username"],
            "role": user["role"],
            "iat": now,
            "exp": now + self.ACCESS_TTL,
            "jti": str(uuid.uuid4()),
        }
        header_b64 = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
        payload_b64 = _b64url(json.dumps(payload, separators=(",", ":")).encode())
        signing = f"{header_b64}.{payload_b64}".encode()
        sig = hmac.new(self.secret, signing, hashlib.sha256).digest()
        return f"{header_b64}.{payload_b64}.{_b64url(sig)}", payload

    def verify_jwt(self, token: str):
        try:
            header_b64, payload_b64, sig_b64 = token.split(".")
            signing = f"{header_b64}.{payload_b64}".encode()
            expected = hmac.new(self.secret, signing, hashlib.sha256).digest()
            if not hmac.compare_digest(_b64url_decode(sig_b64), expected):
                return None
            payload = json.loads(_b64url_decode(payload_b64))
            if not payload.get("exp") or payload["exp"] <= int(time.time()):
                return None
            with self.publisher.connect() as db:
                row = db.execute("SELECT 1 FROM jwt_blacklist WHERE jti = ?", (payload.get("jti"),)).fetchone()
            if row:
                return None
            return payload
        except Exception:
            return None

    def login(self, username: str, password: str):
        with self.publisher.connect() as db:
            row = db.execute("SELECT id, username, password_hash, role FROM users WHERE username = ?", (username,)).fetchone()
        if not row or not _verify_pbkdf2(password, row[2]):
            return None
        user = {"id": row[0], "username": row[1], "role": row[3]}
        access_token, payload = self.sign_jwt(user)
        refresh_token = f"{uuid.uuid4()}-{uuid.uuid4()}"
        with self.publisher.connect() as db:
            db.execute("INSERT INTO refresh_tokens VALUES (?, ?, ?, ?, ?)",
                       (refresh_token, user["id"], user["username"], user["role"], int(time.time()) + self.REFRESH_TTL))
        return {"user": user, "accessToken": access_token, "refreshToken": refresh_token, "expiresAt": payload["exp"]}

    def refresh(self, refresh_token: str):
        now = int(time.time())
        with self.publisher.connect() as db:
            row = db.execute("SELECT user_id, username, role, expires_at FROM refresh_tokens WHERE token = ?", (refresh_token,)).fetchone()
            if not row:
                return None
            db.execute("DELETE FROM refresh_tokens WHERE token = ?", (refresh_token,))
            if row[3] <= now:
                return None
            user = {"id": row[0], "username": row[1], "role": row[2]}
            access_token, payload = self.sign_jwt(user)
            new_refresh = f"{uuid.uuid4()}-{uuid.uuid4()}"
            db.execute("INSERT INTO refresh_tokens VALUES (?, ?, ?, ?, ?)",
                       (new_refresh, user["id"], user["username"], user["role"], now + self.REFRESH_TTL))
        return {"user": user, "accessToken": access_token, "refreshToken": new_refresh, "expiresAt": payload["exp"]}

    def logout(self, token: str | None, refresh_token: str | None):
        with self.publisher.connect() as db:
            if token:
                payload = self.verify_jwt(token)
                if payload and payload.get("jti"):
                    db.execute("INSERT OR IGNORE INTO jwt_blacklist VALUES (?, ?)", (payload["jti"], payload.get("exp", int(time.time()) + 900)))
            if refresh_token:
                db.execute("DELETE FROM refresh_tokens WHERE token = ?", (refresh_token,))


def handler_for(publisher, page, origin, qa=False):
    auth = LocalAuth(publisher)

    class Handler(BaseHTTPRequestHandler):
        def reply(self, status, body, content_type="application/json; charset=utf-8", cookies=None):
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            if cookies:
                for c in cookies:
                    self.send_header("Set-Cookie", c)
            if qa:
                self.send_header("Content-Security-Policy", "connect-src 'self'")
            self.end_headers()
            self.wfile.write(body)

        def reply_json(self, status, data, cookies=None):
            self.reply(status, json.dumps(data, ensure_ascii=False).encode("utf-8"), cookies=cookies)

        def get_token(self):
            header = self.headers.get("Authorization", "")
            if header.startswith("Bearer "):
                return header[7:].strip()
            cookie = SimpleCookie(self.headers.get("Cookie", ""))
            return cookie["vq_access_token"].value if "vq_access_token" in cookie else None

        def get_refresh_cookie(self):
            cookie = SimpleCookie(self.headers.get("Cookie", ""))
            return cookie["vq_refresh_token"].value if "vq_refresh_token" in cookie else None

        def current_user(self):
            token = self.get_token()
            if not token:
                return None
            payload = auth.verify_jwt(token)
            if not payload:
                return None
            return {"id": payload["sub"], "username": payload["username"], "role": payload["role"]}

        def read_body(self):
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 <= size <= LIMIT:
                raise ValueError("too large")
            return self.rfile.read(size) if size else b""

        def do_GET(self):
            if self.headers.get("Host") != origin.removeprefix("http://"):
                self.reply(403, b"{}")
            elif self.path in ("/", "/login") or (qa and self.path == "/viewer"):
                attribute = "data-live-viewer" if self.path == "/viewer" else "data-local-publisher"
                if qa:
                    attribute += " data-qa-local"
                html = page.read_text(encoding="utf-8-sig").replace(
                    '<html lang="vi">', f'<html lang="vi" {attribute}>', 1)
                self.reply(200, html.encode("utf-8"), "text/html; charset=utf-8")
            elif qa and self.path == "/api/live":
                self.reply(200, publisher.snapshot())
            elif self.path == "/admin/sync":
                self.reply(200, json.dumps(publisher.status()).encode())
            elif self.path in ("/api/me", "/api/auth/me"):
                user = self.current_user()
                if not user:
                    self.reply_json(401, {"error": "Chưa đăng nhập hoặc token hết hạn."})
                else:
                    self.reply_json(200, {"user": user})
            elif self.path == "/api/btc/tournament":
                user = self.current_user()
                if not user:
                    self.reply_json(401, {"error": "Chưa đăng nhập."})
                    return
                with publisher.connect() as db:
                    row = db.execute("SELECT payload, updated_at, updated_by FROM tournaments WHERE id = 'default'").fetchone()
                if not row:
                    self.reply_json(200, {"data": None})
                else:
                    self.reply_json(200, {"data": json.loads(row[0]), "updatedAt": row[1], "updatedBy": row[2]})
            else:
                self.reply(404, b"{}")

        def do_POST(self):
            if self.headers.get("Host") != origin.removeprefix("http://") or self.headers.get("Origin") != origin:
                self.reply(403, b"{}")
                return
            if self.path == "/api/auth/login":
                try:
                    data = json.loads(self.read_body() or b"{}")
                    res = auth.login(str(data.get("username") or data.get("email") or "").strip(), str(data.get("password") or ""))
                    if not res:
                        self.reply_json(401, {"error": "Sai tài khoản hoặc mật khẩu BTC."})
                        return
                    cookies = [
                        f"vq_access_token={res['accessToken']}; HttpOnly; SameSite=Lax; Path=/; Max-Age={LocalAuth.ACCESS_TTL}",
                        f"vq_refresh_token={res['refreshToken']}; HttpOnly; SameSite=Lax; Path=/; Max-Age={LocalAuth.REFRESH_TTL}",
                    ]
                    self.reply_json(200, {"user": res["user"], "accessToken": res["accessToken"], "expiresAt": res["expiresAt"]}, cookies=cookies)
                except Exception:
                    self.reply_json(400, {"error": "Dữ liệu đăng nhập không hợp lệ."})
                return
            if self.path == "/api/auth/refresh":
                refresh_tok = self.get_refresh_cookie()
                if not refresh_tok:
                    try:
                        refresh_tok = json.loads(self.read_body() or b"{}").get("refreshToken")
                    except Exception:
                        refresh_tok = None
                res = auth.refresh(refresh_tok) if refresh_tok else None
                if not res:
                    self.reply_json(401, {"error": "Phiên đăng nhập đã hết hạn."})
                    return
                cookies = [
                    f"vq_access_token={res['accessToken']}; HttpOnly; SameSite=Lax; Path=/; Max-Age={LocalAuth.ACCESS_TTL}",
                    f"vq_refresh_token={res['refreshToken']}; HttpOnly; SameSite=Lax; Path=/; Max-Age={LocalAuth.REFRESH_TTL}",
                ]
                self.reply_json(200, {"user": res["user"], "accessToken": res["accessToken"], "expiresAt": res["expiresAt"]}, cookies=cookies)
                return
            if self.path == "/api/auth/logout":
                auth.logout(self.get_token(), self.get_refresh_cookie())
                cookies = [
                    "vq_access_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
                    "vq_refresh_token=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
                ]
                self.reply_json(200, {"ok": True}, cookies=cookies)
                return
            if self.path == "/api/btc/tournament/delete":
                user = self.current_user()
                if not user:
                    self.reply_json(401, {"error": "Chưa đăng nhập hoặc token hết hạn."})
                    return
                try:
                    data = json.loads(self.read_body() or b"{}")
                    event_id = str(data.get("eventId") or "").strip()
                    password = str(data.get("password") or "")
                    if event_id not in ("nam", "mixed", "nữ"):
                        self.reply_json(400, {"error": "Nội dung thi đấu không hợp lệ."})
                        return
                    if not password:
                        self.reply_json(400, {"error": "Vui lòng nhập mật khẩu BTC để xác nhận xoá."})
                        return
                    archive_id = None
                    deleted_at = int(time.time() * 1000)
                    with publisher.connect() as db:
                        urow = db.execute("SELECT password_hash FROM users WHERE id = ?", (user["id"],)).fetchone()
                        if not urow or not _verify_pbkdf2(password, urow[0]):
                            self.reply_json(403, {"error": "Mật khẩu xác thực không đúng."})
                            return
                        trow = db.execute("SELECT payload FROM tournaments WHERE id = 'default'").fetchone()
                        if trow and trow[0]:
                            tdata = json.loads(trow[0])
                            events_map = tdata.get("events") if isinstance(tdata, dict) and isinstance(tdata.get("events"), dict) else tdata
                            if isinstance(events_map, dict) and isinstance(events_map.get(event_id), dict) and events_map[event_id].get("real"):
                                archive_id = "archive/" + str(uuid.uuid4())
                                db.execute(
                                    "INSERT INTO tournaments (id, payload, updated_at, updated_by) VALUES (?, ?, ?, ?)",
                                    (archive_id, json.dumps({"eventId": event_id, "real": events_map[event_id]["real"]}),
                                     deleted_at, user["username"]),
                                )
                                events_map[event_id]["real"] = None
                                db.execute(
                                    "UPDATE tournaments SET payload = ?, updated_at = ?, updated_by = ? WHERE id = 'default' AND payload = ?",
                                    (json.dumps(tdata), deleted_at, user["username"], trow[0]),
                                )
                                if db.execute("SELECT changes()").fetchone()[0] != 1:
                                    raise ValueError("Dữ liệu giải đã thay đổi. Vui lòng đồng bộ lại.")
                    snap_raw = publisher.snapshot()
                    if snap_raw and snap_raw != b"null":
                        snap = json.loads(snap_raw)
                        if isinstance(snap, dict) and isinstance(snap.get("events"), dict) and event_id in snap["events"]:
                            del snap["events"][event_id]
                            publisher.enqueue(json.dumps(snap).encode("utf-8"))
                    self.reply_json(200, {"ok": True, "eventId": event_id, "archiveId": archive_id, "deletedAt": deleted_at})
                except Exception as exc:
                    self.reply_json(400, {"error": str(exc)})
                return
            if self.path != "/admin/sync":
                self.reply(404, b"{}")
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= LIMIT:
                    self.reply(413, b"{}")
                    return
                body = self.rfile.read(size)
                data = json.loads(body)
                events = data.get("events") if isinstance(data, dict) else None
                if events is None:
                    states = [data]
                elif isinstance(events, dict) and events and events.keys() <= {"nam", "mixed", "nữ"}:
                    states = events.values()
                else:
                    raise ValueError("invalid events")
                if not all(isinstance(state, dict) and all(isinstance(state.get(field), list)
                           for field in ("players", "matches", "rounds")) for state in states):
                    raise ValueError("invalid snapshot")
            except (ValueError, UnicodeError):
                self.reply(400, b"{}")
                return
            publisher.enqueue(body)
            self.reply(202, b"{}")

        def do_PUT(self):
            if self.headers.get("Host") != origin.removeprefix("http://") or self.headers.get("Origin") != origin:
                self.reply(403, b"{}")
                return
            user = self.current_user()
            if not user:
                self.reply_json(401, {"error": "Cần xác thực token BTC."})
                return
            try:
                body = self.read_body()
                json.loads(body)
            except Exception:
                self.reply_json(400, {"error": "Payload không hợp lệ."})
                return
            if self.path == "/api/btc/tournament":
                now = int(time.time() * 1000)
                with publisher.connect() as db:
                    db.execute(
                        "INSERT INTO tournaments VALUES ('default', ?, ?, ?) "
                        "ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at, updated_by=excluded.updated_by",
                        (body.decode("utf-8"), now, user["username"]),
                    )
                self.reply_json(200, {"ok": True, "updatedAt": now})
            elif qa and self.path == "/api/live":
                publisher.enqueue(body)
                self.reply_json(200, {"ok": True})
            else:
                self.reply(404, b"{}")

        def do_DELETE(self):
            if self.headers.get("Host") != origin.removeprefix("http://") or self.headers.get("Origin") != origin:
                self.reply(403, b"{}")
                return
            user = self.current_user()
            if not user:
                self.reply_json(401, {"error": "Cần xác thực token BTC."})
                return
            if self.path == "/api/btc/tournament":
                with publisher.connect() as db:
                    db.execute("DELETE FROM tournaments WHERE id = 'default'")
                self.reply_json(200, {"ok": True})
            else:
                self.reply(404, b"{}")

        def log_message(self, *_args):
            pass

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--qa-local", action="store_true", help="Serve a local viewer and never publish externally")
    args = parser.parse_args()
    origin = f"http://127.0.0.1:{args.port}"

    publisher = Publisher(ROOT / f"vq-qa-{args.port}.sqlite3" if args.qa_local else DATABASE, KEY, LIVE)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler_for(publisher, HTML, origin, args.qa_local)) as server:
        if not args.qa_local:
            threading.Thread(target=publisher.run, daemon=True).start()
        print(f"BTC: {origin}", flush=True)
        print(f"Trang xem: {origin + '/viewer' if args.qa_local else LIVE.removesuffix('/api/live')}", flush=True)
        if not args.no_browser:
            webbrowser.open(origin)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
