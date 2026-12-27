from datetime import datetime

import pytest

from wrappedpc.demo import demo_result
from wrappedpc.stats import Stats

NOW = datetime(2026, 12, 20, 12).timestamp()


def at(month=6, day=10, hour=12, year=2026):
    return datetime(year, month, day, hour).timestamp()


def fill(rows):
    s = Stats(NOW)
    for kind, ts in rows:
        s.add_file(kind, ts, None)
    return s.result()


def test_counts_only_2026_and_once():
    s = Stats(NOW)
    assert s.add_file("images", at(), at())                      # both dates: one file
    assert s.add_file("images", at(year=2020), at())             # old photo copied this year
    assert not s.add_file("images", at(year=2025), at(year=2024))
    assert not s.add_file("images", at(12, 28), None)            # in the future
    assert not s.add_file("images", -5, None)
    files = s.result()["files"]
    assert (files["total"], files["created"]) == (2, 2)


def test_year_edges():
    s = Stats(datetime(2027, 1, 5).timestamp())
    assert s.add_file("other", datetime(2026, 1, 1, 0, 0, 0).timestamp(), None)
    assert s.add_file("other", datetime(2026, 12, 31, 23, 59, 59).timestamp(), None)
    assert not s.add_file("other", datetime(2027, 1, 1).timestamp(), None)


def test_missing_data_is_none_never_invented():
    assert fill([]) == {"year": 2026, "files": None, "web": None, "profile": None, "badges": []}
    few = fill([("images", at())] * 3)
    assert few["files"]["total"] == 3
    assert few["files"]["created"] is None      # this system does not record creation dates
    assert few["files"]["topMonth"] is None and few["files"]["topHour"] is None
    assert few["profile"] is None


def test_tie_has_no_winner():
    r = fill([("images", at(3, hour=9))] * 10 + [("images", at(4, hour=10))] * 10)["files"]
    assert r["topMonth"] is None and r["topHour"] is None


WEEKDAYS = [at(m, d, 12) for m in range(1, 13) for d in range(1, 20) if datetime(2026, m, d).weekday() < 5]


@pytest.mark.parametrize("key,rows", [
    ("owl", [("images", at(m, 5, 23)) for m in range(1, 13)] * 4),
    ("lark", [("images", at(m, 5, 7)) for m in range(1, 13)] * 4),
    ("cheetah", [("images", at(5, 5))] * 40),
    ("cat", [("other", at(m, d)) for m, d in ((1, 3), (2, 7), (3, 7), (4, 4))] * 10),
    ("peacock", [("images", t) for t in WEEKDAYS]),
    ("ant", [("documents", t) for t in WEEKDAYS]),
    ("chameleon", [(k, t) for k in ("images", "documents", "audio") for t in WEEKDAYS]),
])
def test_profiles(key, rows):
    p = fill(rows)["profile"]
    assert p["key"] == key and 0 < p["share"] <= 1 and p["source"] == "files"


def test_profile_from_web_when_no_files():
    s = Stats(NOW)
    for _ in range(40):
        s.add_visit("chrome", "a.example", at(11, 4, 12))
    assert s.result()["profile"]["key"] == "chameleon"   # one month of history is not a "sprint"
    assert s.result()["profile"]["source"] == "web"


def test_period_is_what_the_history_really_holds():
    s = Stats(NOW)
    s.add_visit("chrome", "a.example", at(10, 2))
    s.add_visit("chrome", "a.example", at(12, 1))
    s.add_visit("chrome", "a.example", at(12, 1, year=2025))
    s.add_visit("firefox", "b.example", at(3, 3))
    assert s.result()["web"]["periods"] == [
        {"browser": "chrome", "first": "2026-10-02", "last": "2026-12-01"},
        {"browser": "firefox", "first": "2026-03-03", "last": "2026-03-03"}]


def test_demo():
    d = demo_result()
    assert d["demo"] and d["files"]["total"] == 12847 == sum(d["files"]["hours"]) == sum(d["files"]["months"])
    assert (d["files"]["topMonth"], d["files"]["topHour"], d["profile"]["key"]) == (2, 22, "owl")
    assert all(s["host"].endswith(".example") for s in d["web"]["sites"])
    assert d == demo_result()
    assert d["files"]["record"] == {"date": "2026-03-14", "count": 312}


# --- the longer story

def days(*pairs, hour=12, **extra):
    s = Stats(extra.pop("now", NOW))
    for (m, d), n in pairs:
        for _ in range(n):
            s.add_file("other", at(m, d, hour), None, **extra)
    return s.result()["files"]


def test_record_streak_and_pause():
    f = days(((3, 1), 2), ((3, 2), 9), ((3, 3), 1), ((3, 20), 1), ((3, 21), 1))
    assert f["record"] == {"date": "2026-03-02", "count": 9}
    assert f["streak"] == {"days": 3, "first": "2026-03-01", "last": "2026-03-03"}
    assert f["pause"] == {"days": 16, "first": "2026-03-04", "last": "2026-03-19"}   # not the days before or after
    assert f["activeDays"] == 5 and sum(f["days"]) == 14 and len(f["days"]) == 365


def test_equal_streaks_have_no_dates():
    f = days(*[((m, d), 2) for m in (3, 5) for d in (1, 2, 3)])
    assert f["streak"] == {"days": 3, "first": None, "last": None}
    assert f["record"] is None


def test_latest_is_the_end_of_the_night():
    s = Stats(NOW)
    for h, mn in ((23, 59), (0, 10), (4, 12), (6, 0)):
        s.add_file("other", datetime(2026, 11, 9, h, mn).timestamp(), None)
    assert s.result()["files"]["latest"] == {"date": "2026-11-09", "hour": 4, "minute": 12}
    assert days(((3, 1), 20), hour=22)["latest"] is None


def test_halves_wait_for_the_end_of_the_year():
    pairs = ((2, 1), 8), ((8, 1), 12)
    assert days(*pairs)["halves"] == [8, 12]
    assert days(*pairs, now=datetime(2026, 9, 1).timestamp())["halves"] is None


def test_names():
    s = Stats(NOW)
    for kind, name in (("documents", "Rapport_FINAL_v2 (3).docx"), ("documents", "budget - Copie.xlsx"), ("documents", "finalement.txt"),
                       ("documents", "Photo (2019) album.pdf"), ("documents", "envoi v12.pdf"), ("code", "main v2.py"),
                       ("images", "Capture d\u2019e\u0301cran 2026.png"), ("images", "Screenshot_1.png"), ("images", "Capture.PNG"),
                       ("images", "capturer le moment.png")):
        s.add_file(kind, at(), None, 10, name)
    f = s.result()["files"]
    assert f["names"] == {"count": 3, "final": 1, "version": 2, "copy": 2, "best": "Rapport_FINAL_v2 (3).docx"}
    assert f["shots"]["count"] == 3


def test_sizes_oldest_and_folder():
    s = Stats(NOW)
    s.add_file("documents", at(), at(year=2011), 2_000_000, "cv.docx", "/a", "a")
    s.add_file("documents", at(year=2020), at(), 5_000_000, "film.mp4", "/a", "a")
    s.add_file("documents", at(), datetime(1980, 1, 1).timestamp(), 1, "faux.docx", "/b", "b")
    for _ in range(4):
        s.add_file("other", at(), None, 1, "x", "/a", "a")
    s.add_file("documents", at(year=2020), at(year=2019), 9e12, "hors-sujet.mov", "/a", "a")
    f = s.result()["files"]
    assert f["bytes"] == 7_000_005 and f["biggest"] == {"bytes": 5_000_000, "name": "film.mp4"}
    assert f["oldest"] == {"name": "cv.docx", "date": "2011-06-10", "years": 15}
    assert f["folder"] == {"name": "a", "count": 6}


def test_web_story():
    s = Stats(NOW)
    for d in range(1, 31):
        s.add_visit("edge", "matin.example", at(9, d, 8))
        s.add_visit("edge", "nuit.example", at(10, d, 23))
        s.add_visit("edge", "midi.example", at(11, d, 14))
    for _ in range(20):
        s.add_visit("edge", "jeu.example", at(9, 15, 15))
        s.add_visit("edge", "recent.example", at(11, 29, 15))      # may still be going on
        s.add_visit("edge", "debut.example", at(9, 2, 15))         # may have started before the history
    w = s.result()["web"]
    assert w["dayNight"] == {"morning": "matin.example", "night": "nuit.example"}
    assert w["crush"] == {"host": "jeu.example", "count": 20, "first": "2026-09-15", "last": "2026-09-15"}
    assert w["distinct"] == 6


def test_badges_are_earned():
    assert fill([("images", at())] * 40)["badges"] == []
    assert fill([("images", at())] * 1000)["badges"] == [{"key": "photographer", "value": 1000}]
    d = demo_result()
    assert len(d["badges"]) == 5
    f = d["files"]
    missing = [k for k in ("record", "streak", "pause", "latest", "halves", "bytes", "biggest", "shots", "names", "oldest", "folder", "topWeekday") if f[k] is None]
    assert not missing and d["web"]["crush"] and d["web"]["dayNight"]


def test_names_in_other_languages():
    s = Stats(NOW)
    for name in ("Captura de pantalla 1.png", "Captura de Tela 2.png", "Bildschirmfoto 2026.png", "Schermata 3.png", "Schermafbeelding 4.png"):
        s.add_file("images", at(), None, 10, name)
    for name in ("carta - copia.docx", "Brief - Kopie.docx", "relatório - Cópia.docx"):
        s.add_file("documents", at(), None, 10, name)
    f = s.result()["files"]
    assert f["shots"]["count"] == 5 and f["names"]["copy"] == 3
