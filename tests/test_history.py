import sqlite3
import tempfile
from contextlib import closing
from datetime import datetime
from pathlib import Path

import pytest

from wrappedpc import history
from wrappedpc.stats import Stats

END = 0x20000000
TYPED, FRAME = 1 | END, 3 | END


def t(month=11, day=3, year=2026):
    return datetime(year, month, day, 21).timestamp()


def chrome(path: Path, visits, guid_column=True):
    path.parent.mkdir(parents=True)
    with closing(sqlite3.connect(path)) as db:
        db.execute("CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT)")
        extra = ", originator_cache_guid TEXT" if guid_column else ""
        db.execute(f"CREATE TABLE visits (id INTEGER PRIMARY KEY, url INT, visit_time INT, transition INT{extra})")
        for i, (url, ts, transition, guid) in enumerate(visits, 1):
            db.execute("INSERT INTO urls VALUES (?, ?)", (i, url))
            row = (i, i, int((ts + history.CHROME_EPOCH) * 1e6), transition) + ((guid,) if guid_column else ())
            db.execute(f"INSERT INTO visits VALUES ({','.join('?' * len(row))})", row)
        db.commit()


def firefox(path: Path, visits):
    path.parent.mkdir(parents=True)
    with closing(sqlite3.connect(path)) as db:
        db.execute("CREATE TABLE moz_places (id INTEGER PRIMARY KEY, url TEXT)")
        db.execute("CREATE TABLE moz_historyvisits (id INTEGER PRIMARY KEY, from_visit INT, place_id INT, visit_date INT, visit_type INT)")
        for i, (url, ts, kind, origin) in enumerate(visits, 1):
            db.execute("INSERT INTO moz_places VALUES (?, ?)", (i, url))
            db.execute("INSERT INTO moz_historyvisits VALUES (?, ?, ?, ?, ?)", (i, origin, i, int(ts * 1e6), kind))
        db.commit()


@pytest.fixture
def home(tmp_path, monkeypatch):
    monkeypatch.setattr(history, "roots", lambda: {b: [tmp_path / b] for b in history.BROWSERS})
    temp = tmp_path / "temp"
    temp.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(temp))
    return tmp_path


def read(browser):
    s = Stats(datetime(2026, 12, 20).timestamp())
    problems = history.read_browser(browser, s)
    return s.result()["web"], problems


def test_chrome(home):
    chrome(home / "chrome/Default/History", [
        ("https://www.site.example/a", t(), TYPED, ""), ("https://site.example/b", t(12), TYPED, None),
        ("https://frame.example/", t(), FRAME, ""), ("https://redirect.example/", t(), 1, ""),
        ("https://phone.example/", t(), TYPED, "abc"), ("https://old.example/", t(year=2025), TYPED, ""),
        ("chrome://settings", t(), TYPED, ""), ("http://localhost:3000/", t(), TYPED, ""), ("file:///C:/x.pdf", t(), TYPED, "")])
    chrome(home / "chrome/Profile 1/History", [("https://other.example/", t(), TYPED, "")], guid_column=False)
    web, problems = read("chrome")
    assert problems == []
    assert web["sites"] == [{"host": "site.example", "count": 2}, {"host": "other.example", "count": 1}]
    assert web["periods"] == [{"browser": "chrome", "first": "2026-11-03", "last": "2026-12-03"}]
    assert list((home / "temp").iterdir()) == []          # copies are gone


def test_firefox(home):
    firefox(home / "firefox/x.default/places.sqlite", [
        ("https://start.example/", t(), 1, 0), ("https://landing.example/", t(), 5, 1),
        ("https://embed.example/", t(), 4, 0), ("https://file.example/z.zip", t(), 7, 0)])
    web, _ = read("firefox")
    assert [s["host"] for s in web["sites"]] == ["landing.example"]


def test_visits_still_in_the_wal(home):
    path = home / "firefox/x.default/places.sqlite"
    firefox(path, [("https://a.example/", t(), 1, 0)])
    with closing(sqlite3.connect(path)) as db:            # the browser is still open
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("INSERT INTO moz_places VALUES (9, 'https://b.example/')")
        db.execute("INSERT INTO moz_historyvisits VALUES (9, 0, 9, ?, 1)", (int(t() * 1e6),))
        db.commit()
        assert len(read("firefox")[0]["sites"]) == 2


def test_damaged_history_is_reported_and_cleaned(home):
    path = home / "edge/Default/History"
    path.parent.mkdir(parents=True)
    path.write_bytes(b"not a database" * 100)
    assert read("edge") == (None, [{"code": "browser_locked", "name": "edge"}])
    assert list((home / "temp").iterdir()) == []


def test_missing_browser(home):
    assert read("chrome")[1] == [{"code": "browser_missing", "name": "chrome"}]


def test_never_touches_passwords_or_cookies(home, monkeypatch):
    chrome(home / "chrome/Default/History", [("https://a.example/", t(), TYPED, "")])
    for secret in ("Login Data", "Cookies", "Web Data"):
        (home / "chrome/Default" / secret).write_text("secret")
    copied = []
    real = history.shutil.copyfile
    monkeypatch.setattr(history.shutil, "copyfile", lambda a, b: (copied.append(Path(a).name), real(a, b))[1])
    read("chrome")
    assert set(copied) <= {"History", "History-wal", "History-journal"}
    for secret in ("Login Data", "Cookies", "logins.json", "key4.db", "cookies.sqlite"):
        with pytest.raises(ValueError):
            history.copy_history(home / secret, home)


def test_original_is_untouched(home):
    path = home / "chrome/Default/History"
    chrome(path, [("https://a.example/", t(), TYPED, "")])
    before = path.read_bytes(), path.stat().st_mtime_ns
    read("chrome")
    assert before == (path.read_bytes(), path.stat().st_mtime_ns)
    assert [p.name for p in path.parent.iterdir()] == ["History"]
