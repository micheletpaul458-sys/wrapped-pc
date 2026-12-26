"""Fake data, fed through the same calculations as real data."""
from __future__ import annotations

import random
from datetime import date, datetime, timedelta

from . import YEAR
from .stats import Stats

HOURS = [640, 310, 120, 30, 10, 12, 45, 160, 420, 590, 680, 620, 380, 410, 590, 640, 600, 510, 480, 390, 720, 1280, 1904, 1306]
MONTHS = [980, 1010, 1742, 1120, 1060, 890, 610, 430, 1240, 1335, 1210, 1220]
KINDS = {"images": 5267, "documents": 3469, "videos": 1542, "audio": 1028, "archives": 642, "code": 385, "other": 514}
SIZES = {"images": 4.2, "documents": .9, "videos": 31, "audio": 6, "archives": 14, "code": .02, "other": 1}  # megabytes
WEEK = [1, 1.35, 1.1, 1, .9, .6, .55]
RECORD = date(YEAR, 3, 14)
FOLDERS = {"Photos": 34, "Projets 2026": 22, "Factures": 12, "Musique": 11, "Vrac": 21}
# site: (page views, usual hours)
SITES = {"video.example": (1312, (20, 21, 22, 23, 0)), "forum.example": (874, (12, 13, 18, 19)),
         "photo.example": (655, (14, 15, 16, 21)), "radio.example": (498, (7, 8, 9)), "sport.example": (301, (12, 18, 19))}


def _days(rng: random.Random, month: int, count: int) -> list[date]:
    first = date(YEAR, month, 1)
    last = (first.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
    days = [first + timedelta(days=i) for i in range((last - first).days + 1)]
    off = {date(YEAR, 8, d) for d in range(2, 13)}                         # holidays
    days = [d for d in days if d not in off and (month in (9, 10) or rng.random() > .1)]
    fixed = [RECORD] * 312 if month == RECORD.month else []
    spread = [d for d in days if d != RECORD]
    return fixed + spread + rng.choices(spread, [WEEK[d.weekday()] for d in spread], k=count - len(fixed) - len(spread))


def demo_result() -> dict:
    rng = random.Random(YEAR)
    stats = Stats(datetime(YEAR + 1, 1, 1).timestamp())
    hours = [h for h, n in enumerate(HOURS) for _ in range(n)]
    kinds = [k for k, n in KINDS.items() for _ in range(n)]
    days = [d for m, n in enumerate(MONTHS, 1) for d in _days(rng, m, n)]
    rng.shuffle(hours)
    rng.shuffle(kinds)
    special = {"documents": iter(["Budget final v3 (2).xlsx", "CV.docx"]), "videos": iter(["Concert.mp4"])}
    shots = names = 0
    for i, (day, hour, kind) in enumerate(zip(days, hours, kinds)):
        ts = datetime(day.year, day.month, day.day, hour, rng.randrange(60)).timestamp()
        born = ts if i % 5 < 3 else datetime(YEAR - 1, 6, 1).timestamp()
        size, name = int(SIZES[kind] * 1e6 * rng.uniform(.3, 1.7)), next(special.get(kind, iter(())), "")
        if name == "CV.docx":
            born = datetime(2011, 9, 5).timestamp()
        elif name == "Concert.mp4":
            size = 6_200_000_000
        elif not name:
            name = f"{kind} {i}"
            if kind == "images" and shots < 418 and rng.random() < .1:
                shots, name = shots + 1, f"Screenshot {i}.png"
            elif kind == "documents" and names < 137 and rng.random() < .05:
                names, name = names + 1, f"note {i} " + ("final", "v2", "(1)", "final", "v4")[names % 5] + ".docx"
        folder = rng.choices(list(FOLDERS), list(FOLDERS.values()))[0]
        stats.add_file(kind, ts, born, size, name, folder, folder)

    first = {"chrome": date(YEAR, 10, 2), "firefox": date(YEAR, 3, 14)}
    last = date(YEAR, 12, 30)

    def visit(browser: str, site: str, day: date, hour: int) -> None:
        stats.add_visit(browser, site, datetime(day.year, day.month, day.day, hour, rng.randrange(60)).timestamp())

    for browser, start in first.items():
        length = (last - start).days
        for site, (n, usual) in SITES.items():
            for i in range(n * 3 // 4 if browser == "chrome" else n - n * 3 // 4):
                visit(browser, site, start + timedelta(days={0: 0, 1: length}.get(i, rng.randint(0, length))), rng.choice(usual))
    for _ in range(214):                                                   # a passion that lasted nine days
        visit("chrome", "puzzle.example", date(YEAR, 10, 20) + timedelta(days=rng.randint(0, 8)), 17)
    for i in range(231):
        visit("chrome", f"site-{i}.example", first["chrome"] + timedelta(days=rng.randint(0, 80)), rng.randint(10, 20))
    return {**stats.result(), "demo": True, "problems": []}
