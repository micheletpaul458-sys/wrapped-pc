"""Browser history: Chrome, Edge, Firefox.

Only the history database is copied, to a private temporary folder deleted right after.
Passwords and cookies live in other files, which this module refuses to touch.
"""
from __future__ import annotations

import os
import shutil
import sqlite3
import sys
import tempfile
import time
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Iterator
from urllib.parse import urlsplit

from . import YEAR
from .stats import Stats

ALLOWED = {"History", "places.sqlite"}
TEMP_PREFIX = "wrappedpc2026-"
CHROME_EPOCH = 11644473600  # seconds between 1601 and 1970
BROWSERS = ("chrome", "edge", "firefox")


def roots() -> dict[str, list[Path]]:
    home = Path.home()
    if sys.platform == "win32":
        local = Path(os.environ.get("LOCALAPPDATA") or home / "AppData/Local")
        roaming = Path(os.environ.get("APPDATA") or home / "AppData/Roaming")
        store = list((local / "Packages").glob("Mozilla.Firefox_*/LocalCache/Roaming/Mozilla/Firefox/Profiles"))
        return {"chrome": [local / "Google/Chrome/User Data"], "edge": [local / "Microsoft/Edge/User Data"],
                "firefox": [roaming / "Mozilla/Firefox/Profiles", *store]}
    if sys.platform == "darwin":
        lib = home / "Library/Application Support"
        return {"chrome": [lib / "Google/Chrome"], "edge": [lib / "Microsoft Edge"],
                "firefox": [lib / "Firefox/Profiles"]}
    return {"chrome": [home / ".config/google-chrome"], "edge": [home / ".config/microsoft-edge"],
            "firefox": [home / ".mozilla/firefox", home / "snap/firefox/common/.mozilla/firefox"]}


def databases(browser: str) -> list[Path]:
    """History databases of every profile of a browser."""
    pattern = ["*/places.sqlite"] if browser == "firefox" else ["Default/History", "Profile */History"]
    found = []
    for root in roots()[browser]:
        for p in pattern:
            try:
                found += [f for f in root.glob(p) if f.is_file()]
            except OSError:
                pass
    return sorted(set(found))


def copy_history(source: Path, folder: Path) -> Path:
    if source.name not in ALLOWED:
        raise ValueError(f"refusing to read {source.name}")
    target = folder / source.name
    shutil.copyfile(source, target)
    for suffix in ("-wal", "-journal"):  # the latest visits may still be in these side files
        side = source.with_name(source.name + suffix)
        try:
            shutil.copyfile(side, folder / side.name)
        except FileNotFoundError:
            pass
    return target


def site_of(url: str) -> str | None:
    try:
        parts = urlsplit(url)
        host = parts.hostname
    except ValueError:
        return None
    if parts.scheme not in ("http", "https") or not host or "." not in host or host.startswith("127."):
        return None
    host = host.removeprefix("www.")
    try:
        return host.encode("ascii").decode("idna") if "xn--" in host else host
    except UnicodeError:
        return host


def _columns(db: sqlite3.Connection, table: str) -> set[str]:
    return {row[1] for row in db.execute(f"PRAGMA table_info({table})")}


def read_visits(copy: Path) -> Iterator[tuple[str, float]]:
    """(site, timestamp) of the pages opened in YEAR, without frames, redirects or other devices."""
    start, end = datetime(YEAR, 1, 1).timestamp(), datetime(YEAR + 1, 1, 1).timestamp()
    with closing(sqlite3.connect(copy)) as db:
        db.text_factory = lambda raw: raw.decode("utf-8", "replace")
        if copy.name == "History":
            # visits received by sync come from another device
            local = "AND ifnull(v.originator_cache_guid, '') = ''" \
                if "originator_cache_guid" in _columns(db, "visits") else ""
            rows = db.execute(
                f"""SELECT u.url, v.visit_time / 1000000.0 - {CHROME_EPOCH} FROM visits v JOIN urls u ON u.id = v.url
                WHERE v.visit_time >= ? AND v.visit_time < ?
                AND (v.transition & 255) NOT IN (3, 4) AND (v.transition & 536870912) != 0 {local}""",
                (int((start + CHROME_EPOCH) * 1e6), int((end + CHROME_EPOCH) * 1e6)))
        else:
            rows = db.execute(
                """SELECT p.url, v.visit_date / 1000000.0 FROM moz_historyvisits v JOIN moz_places p ON p.id = v.place_id
                WHERE v.visit_date >= ? AND v.visit_date < ? AND v.visit_type NOT IN (4, 7, 8)
                AND v.id NOT IN (SELECT from_visit FROM moz_historyvisits WHERE visit_type IN (5, 6))""",
                (int(start * 1e6), int(end * 1e6)))
        for url, ts in rows:
            site = site_of(url or "")
            if site:
                yield site, ts


def remove_leftovers() -> None:
    """Deletes our own temporary copies if a previous run was interrupted."""
    for old in Path(tempfile.gettempdir()).glob(TEMP_PREFIX + "*"):
        try:
            if old.is_dir() and not old.is_symlink() and time.time() - old.stat().st_mtime > 3600:
                shutil.rmtree(old, ignore_errors=True)
        except OSError:
            pass


def read_browser(browser: str, stats: Stats) -> list[dict]:
    """Feeds `stats`; returns what could not be read."""
    paths = databases(browser)
    if not paths:
        return [{"code": "browser_missing", "name": browser}]
    failed = False
    for source in paths:
        try:
            with tempfile.TemporaryDirectory(prefix=TEMP_PREFIX, ignore_cleanup_errors=True) as tmp:
                visits = list(read_visits(copy_history(source, Path(tmp))))
        except (OSError, sqlite3.Error):
            failed = True
            continue
        for site, ts in visits:
            stats.add_visit(browser, site, ts)
    return [{"code": "browser_locked", "name": browser}] if failed else []
