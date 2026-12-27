"""Small local server between the interface and the analysis. Listens on 127.0.0.1 only."""
from __future__ import annotations

import json
import os
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from . import YEAR, __version__, files, history, system
from .demo import demo_result
from .stats import Stats

WEB = Path(__file__).parent / "web"
TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8"}
# The browser engine itself refuses any connection other than to this program.
CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; "
       "img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
MAX_BODY = 40 * 1024 * 1024
PNG = b"\x89PNG\r\n\x1a\n"


class Job:
    """One analysis, run in the background."""

    def __init__(self, folders: list[str], browsers: list[str]) -> None:
        self.folders, self.browsers = folders, browsers
        self.phase, self.count = "files", 0
        self.result: dict | None = None
        self.error = False
        self.cancel = threading.Event()
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self) -> None:
        try:
            stats = Stats(time.time())
            problems = files.scan(self.folders, stats, self._seen, self.cancel.is_set)
            for browser in self.browsers:
                if self.cancel.is_set():
                    return
                self.phase = browser
                problems += history.read_browser(browser, stats)
            self.result = {**stats.result(), "demo": False, "problems": problems}
        except Exception:  # reported to the person by the interface
            self.error = True

    def _seen(self, count: int) -> None:
        self.count = count

    def status(self) -> dict:
        return {"phase": self.phase, "count": self.count, "result": self.result, "error": self.error}


class App:
    def __init__(self) -> None:
        self.token = secrets.token_urlsafe(24)
        self.window = None       # native window, when there is one
        self.job: Job | None = None
        self.last_seen = time.time()
        self.quit = threading.Event()
        app = self

        class Bound(Handler):
            pass
        Bound.app = app
        self.http = ThreadingHTTPServer(("127.0.0.1", 0), Bound)
        self.http.daemon_threads = True
        self.port = self.http.server_address[1]
        threading.Thread(target=self.http.serve_forever, daemon=True).start()

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.port}/#{self.token}"

    def close(self) -> None:
        if self.job:
            self.job.cancel.set()
        self.quit.set()
        self.http.shutdown()
        self.http.server_close()

    # --- actions called by the interface

    def boot(self, _: dict) -> dict:
        return {"lang": system.language(), "year": YEAR, "version": __version__, "native": self.window is not None,
                "folders": system.usual_folders(),
                "browsers": [{"key": b, "found": bool(history.databases(b))} for b in history.BROWSERS]}

    def analyze(self, body: dict) -> dict:
        folders = [f for f in body.get("folders", []) if isinstance(f, str) and os.path.isabs(f)]
        browsers = [b for b in history.BROWSERS if b in body.get("browsers", [])]
        if not folders and not browsers:
            return {"ok": False}
        self.cancel({})
        self.job = Job(folders, browsers)
        return {"ok": True}

    def status(self, _: dict) -> dict:
        return self.job.status() if self.job else {"error": True}

    def cancel(self, _: dict) -> dict:
        if self.job:
            self.job.cancel.set()
            self.job = None
        return {"ok": True}

    def demo(self, _: dict) -> dict:
        return demo_result()

    def folder(self, body: dict) -> dict:
        """Asks for a folder with the system dialog, or checks a typed path."""
        typed = body.get("path")
        if typed is None and self.window is not None:
            import webview
            picked = self.window.create_file_dialog(webview.FileDialog.FOLDER)
            if not picked:
                return {"path": None}
            typed = picked[0] if isinstance(picked, (list, tuple)) else picked
        path = os.path.expanduser(str(typed or "").strip().strip('"'))
        return {"path": path} if os.path.isabs(path) and os.path.isdir(path) else {"path": None, "invalid": True}

    def ping(self, _: dict) -> dict:
        return {"ok": True}

    def leave(self, _: dict) -> dict:
        self.quit.set()
        if self.window is not None:
            threading.Timer(.2, self.window.destroy).start()
        return {"ok": True}

    def save(self, png: bytes, card: str = "") -> dict:
        """Writes the exported image where the person chooses. The only file this program creates for good."""
        if not png.startswith(PNG):
            return {"saved": False, "error": True}
        name = f"wrapped-pc-{YEAR}-{card}.png" if card.isascii() and card.isalpha() and len(card) < 20 else f"wrapped-pc-{YEAR}.png"
        if self.window is None:
            return {"download": name}
        import webview
        target = self.window.create_file_dialog(webview.FileDialog.SAVE, save_filename=name,
                                                file_types=("PNG (*.png)",))
        if not target:
            return {"saved": False}
        path = Path(target[0] if isinstance(target, (list, tuple)) else target)
        if path.suffix.lower() != ".png":
            path = path.with_name(path.name + ".png")
        try:
            path.write_bytes(png)
        except OSError:
            return {"saved": False, "error": True}
        return {"saved": True, "name": path.name}


class Handler(BaseHTTPRequestHandler):
    app: App
    ACTIONS = {"boot", "analyze", "status", "cancel", "demo", "folder", "ping", "leave"}

    def log_message(self, *_: object) -> None:
        pass  # nothing about the person is ever logged

    def _host_ok(self) -> bool:
        return self.headers.get("Host") == f"127.0.0.1:{self.app.port}"

    def _send(self, code: int, body: bytes, kind: str) -> None:
        self.send_response(code)
        for key, value in {"Content-Type": kind, "Content-Length": str(len(body)), "Cache-Control": "no-store",
                           "Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff",
                           "Referrer-Policy": "no-referrer"}.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        name = urlsplit(self.path).path.lstrip("/") or "index.html"
        path = (WEB / name).resolve()
        if not self._host_ok() or not path.is_relative_to(WEB.resolve()) or path.suffix not in TYPES or not path.is_file():
            return self._send(404, b"", "text/plain")
        self._send(200, path.read_bytes(), TYPES[path.suffix])

    def do_POST(self) -> None:
        size = int(self.headers.get("Content-Length") or 0)
        given = self.headers.get("X-Token") or ""
        if not self._host_ok() or not secrets.compare_digest(given.encode(), self.app.token.encode()) or size > MAX_BODY:
            self.close_connection = True
            return self._send(403, b"{}", "application/json")
        raw = self.rfile.read(size)
        self.app.last_seen = time.time()
        action = self.path.removeprefix("/api/")
        try:
            if action == "save":
                answer = self.app.save(raw, self.headers.get("X-Card") or "")
            elif action in self.ACTIONS:
                body = json.loads(raw or b"{}")
                answer = getattr(self.app, action)(body if isinstance(body, dict) else {})
            else:
                return self._send(404, b"{}", "application/json")
        except Exception:
            return self._send(500, b"{}", "application/json")
        self._send(200, json.dumps(answer).encode(), "application/json")
