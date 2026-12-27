"""Turns raw events into the numbers shown on the cards.

Rule: a value that cannot be established is None, and the interface hides its card.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

from . import YEAR

MIN_FOR_RHYTHM = 10    # below this, "busiest month / hour" means nothing
MIN_FOR_PROFILE = 30   # below this, no profile
NIGHT = (21, 22, 23, 0, 1, 2, 3, 4)
MORNING = (5, 6, 7, 8)
FORENOON = (5, 6, 7, 8, 9, 10, 11)
DAYS = 366 if YEAR % 4 == 0 else 365

# File names as Windows, macOS and the usual tools write them in the seven languages.
SCREENSHOT = re.compile(r"^(screen ?shot|schermata|schermafbeelding|schermopname|bildschirmfoto|captura de (pantalla|tela|ecr[ãa])"
                        r"|capture d.?[ée]cran|capture ?(\(?\d+\)?)?\.)")
NAME_MARKS = {
    "final": re.compile(r"(?<![^\W_])final(e|s|es)?(?![^\W_])"),
    "version": re.compile(r"(?<![^\W_])v ?\d{1,3}(?![^\W_])"),
    "copy": re.compile(r"\(\d{1,3}\)(?=\.[^.]*$|$)|(?<![^\W_])(copie|copy|copia|c[óo]pia|kopie)(?![^\W_])"),
}


def in_year(ts: float | None, now: float) -> datetime | None:
    """Local date of a timestamp if it falls in YEAR and is not in the future."""
    when = local(ts, now)
    return when if when and when.year == YEAR else None


def local(ts: float | None, now: float) -> datetime | None:
    if ts is None or ts <= 0 or ts > now + 60:
        return None
    try:
        return datetime.fromtimestamp(ts)
    except (OverflowError, OSError, ValueError):
        return None


def single_top(values: list[int]) -> int | None:
    """Index of the highest value, or None when there is a tie or not enough data."""
    if sum(values) < MIN_FOR_RHYTHM:
        return None
    best = max(values)
    return values.index(best) if values.count(best) == 1 else None


def winner(counts: Counter, least: int) -> tuple | None:
    """(key, count) of the only leader with at least `least`, or None."""
    top = counts.most_common(2)
    if not top or top[0][1] < least or (len(top) == 2 and top[0][1] == top[1][1]):
        return None
    return top[0]


class Rhythm:
    def __init__(self) -> None:
        self.months = [0] * 12
        self.hours = [0] * 24
        self.weekdays = [0] * 7
        self.days = [0] * DAYS
        self.total = 0

    def add(self, when: datetime) -> None:
        self.months[when.month - 1] += 1
        self.hours[when.hour] += 1
        self.weekdays[when.weekday()] += 1
        self.days[when.timetuple().tm_yday - 1] += 1
        self.total += 1

    @property
    def weekend(self) -> int:
        return self.weekdays[5] + self.weekdays[6]


def iso(index: int) -> str:
    return (date(YEAR, 1, 1) + timedelta(days=index)).isoformat()


def longest_run(flags: list[bool], least: int) -> dict | None:
    """Longest run of True. Its dates are given only when no other run is as long."""
    runs, start = [], None
    for i, flag in enumerate([*flags, False]):
        if flag and start is None:
            start = i
        elif not flag and start is not None:
            runs.append((i - start, start))
            start = None
    if not runs or max(runs)[0] < least:
        return None
    length = max(runs)[0]
    same = [s for n, s in runs if n == length]
    only = len(same) == 1
    return {"days": length, "first": iso(same[0]) if only else None, "last": iso(same[0] + length - 1) if only else None}


class Stats:
    def __init__(self, now: float) -> None:
        self.now = now
        self.files = Rhythm()
        self.kinds: Counter[str] = Counter()
        self.created = 0
        self.created_known = False
        self.bytes = 0
        self.biggest: tuple[int, str] | None = None
        self.latest: datetime | None = None
        self.shots = [0] * 12
        self.marks: Counter[str] = Counter()
        self.marked = 0
        self.best_name: tuple[int, str] = (1, "")
        self.oldest: tuple[datetime, str] | None = None
        self.folders: Counter[str] = Counter()
        self.folder_names: dict[str, str] = {}

        self.web = Rhythm()
        self.sites: Counter[str] = Counter()
        self.forenoon: Counter[str] = Counter()
        self.night: Counter[str] = Counter()
        self.site_days: dict[str, list[date]] = {}
        self.periods: dict[str, list[datetime]] = {}

    def add_file(self, kind: str, modified: float | None, created: float | None, size: int = 0,
                 name: str = "", folder: str = "", folder_name: str = "") -> bool:
        """Counts a file once if it was created or modified in YEAR."""
        born, changed = in_year(created, self.now), in_year(modified, self.now)
        if created is not None:
            self.created_known = True
        when = changed or born
        if when is None:
            return False
        self.files.add(when)
        self.kinds[kind] += 1
        self.created += born is not None
        self.bytes += size
        if name and (self.biggest is None or size > self.biggest[0]):
            self.biggest = (size, name)
        if when.hour < 5 and (self.latest is None or when.time() > self.latest.time()):
            self.latest = when
        if folder:
            self.folders[folder] += 1
            self.folder_names[folder] = folder_name
        if name:
            self._read_name(kind, name, when)
        first = local(created, self.now)
        if changed and name and first and 1990 <= first.year < YEAR and (self.oldest is None or first < self.oldest[0]):
            self.oldest = (first, name)
        return True

    def _read_name(self, kind: str, name: str, when: datetime) -> None:
        plain = unicodedata.normalize("NFC", name).lower()
        if kind == "images" and SCREENSHOT.match(plain):
            self.shots[when.month - 1] += 1
            return
        if kind == "code":
            return
        found = [key for key, pattern in NAME_MARKS.items() if pattern.search(plain)]
        self.marks.update(found)
        self.marked += bool(found)
        if len(found) > self.best_name[0]:
            self.best_name = (len(found), name)

    def add_visit(self, browser: str, host: str, ts: float) -> bool:
        when = in_year(ts, self.now)
        if when is None:
            return False
        self.web.add(when)
        self.sites[host] += 1
        if when.hour in FORENOON:
            self.forenoon[host] += 1
        elif when.hour in NIGHT:
            self.night[host] += 1
        seen = self.site_days.setdefault(host, [when.date(), when.date()])
        seen[0], seen[1] = min(seen[0], when.date()), max(seen[1], when.date())
        span = self.periods.setdefault(browser, [when, when])
        span[0], span[1] = min(span[0], when), max(span[1], when)
        return True

    def result(self) -> dict:
        r = {"year": YEAR, "files": self._files(), "web": self._web(), "profile": self._profile()}
        return {**r, "badges": badges(r)}

    def _files(self) -> dict | None:
        f = self.files
        if not f.total:
            return None
        record = single_top(f.days)
        active = [i for i, n in enumerate(f.days) if n]
        inside = [active[0] <= i <= active[-1] and not n for i, n in enumerate(f.days)]
        halves = [sum(f.months[:6]), sum(f.months[6:])]
        # Comparing the halves of a year that is not over would favour the first one.
        ended = datetime.fromtimestamp(self.now) >= datetime(YEAR, 12, 15)
        shots, folder = sum(self.shots), winner(self.folders, 5)
        return {
            "total": f.total,
            "created": self.created if self.created_known else None,
            "kinds": [{"key": k, "count": n} for k, n in self.kinds.most_common()],
            "months": f.months, "topMonth": single_top(f.months),
            "hours": f.hours, "topHour": single_top(f.hours),
            "weekdays": f.weekdays, "topWeekday": single_top(f.weekdays),
            "days": f.days if f.total >= MIN_FOR_RHYTHM else None, "activeDays": len(active),
            "record": {"date": iso(record), "count": f.days[record]} if record is not None and f.days[record] >= 3 else None,
            "streak": longest_run([n > 0 for n in f.days], 3),
            "pause": longest_run(inside, 3) if f.total >= MIN_FOR_RHYTHM else None,
            "latest": {"date": self.latest.date().isoformat(), "hour": self.latest.hour, "minute": self.latest.minute}
            if self.latest else None,
            "halves": halves if ended and min(halves) and halves[0] != halves[1] and f.total >= MIN_FOR_RHYTHM else None,
            "bytes": self.bytes if self.bytes >= 1_000_000 else None,
            "biggest": {"bytes": self.biggest[0], "name": self.biggest[1]}
            if self.biggest and self.biggest[0] >= 1_000_000 else None,
            "shots": {"count": shots, "topMonth": single_top(self.shots), "best": max(self.shots)} if shots >= 3 else None,
            "names": {"count": self.marked, **{k: self.marks[k] for k in NAME_MARKS}, "best": self.best_name[1] or None}
            if self.marked >= 2 else None,
            "oldest": self._oldest(),
            "folder": {"name": self.folder_names[folder[0]], "count": folder[1]} if folder and len(self.folders) > 1 else None,
        }

    def _oldest(self) -> dict | None:
        if not self.oldest:
            return None
        years = YEAR - self.oldest[0].year
        return {"name": self.oldest[1], "date": self.oldest[0].date().isoformat(), "years": years} if years >= 2 else None

    def _web(self) -> dict | None:
        if not self.sites:
            return None
        morning, night = winner(self.forenoon, 5), winner(self.night, 5)
        return {
            "visits": self.web.total, "distinct": len(self.sites),
            "sites": [{"host": h, "count": n} for h, n in self.sites.most_common(5)],
            "periods": [{"browser": b, "first": a.date().isoformat(), "last": z.date().isoformat()}
                        for b, (a, z) in sorted(self.periods.items())],
            "dayNight": {"morning": morning[0], "night": night[0]} if morning and night else None,
            "crush": self._crush(),
        }

    def _crush(self) -> dict | None:
        """A site visited a lot over at most two weeks, neither at the edge of the history nor since."""
        start = min(a for a, _ in self.periods.values()).date()
        end = max(z for _, z in self.periods.values()).date()
        found = [(n, h) for h, n in self.sites.items() if n >= 15
                 and (self.site_days[h][1] - self.site_days[h][0]).days < 14
                 and (self.site_days[h][0] - start).days >= 7 and (end - self.site_days[h][1]).days >= 21]
        if not found:
            return None
        count, host = max(found)
        first, last = self.site_days[host]
        return {"host": host, "count": count, "first": first.isoformat(), "last": last.isoformat()}

    def _profile(self) -> dict | None:
        """First rule that matches wins. Each profile carries the figure that justifies it."""
        source, r = "files", self.files
        if r.total < MIN_FOR_PROFILE:
            source, r = "web", self.web
        if r.total < MIN_FOR_PROFILE:
            return None

        def out(key: str, share: float) -> dict:
            return {"key": key, "share": round(share, 4), "source": source}

        night = sum(r.hours[h] for h in NIGHT) / r.total
        morning = sum(r.hours[h] for h in MORNING) / r.total
        if night >= .35:
            return out("owl", night)
        if morning >= .30:
            return out("lark", morning)
        if source == "files":
            # A few weeks of browser history cannot tell which month stood out.
            if max(r.months) / r.total >= .35:
                return out("cheetah", max(r.months) / r.total)
        if r.weekend / r.total >= .40:
            return out("cat", r.weekend / r.total)
        if source == "files":
            if self.kinds["images"] / r.total >= .50:
                return out("peacock", self.kinds["images"] / r.total)
            if self.kinds["documents"] / r.total >= .50:
                return out("ant", self.kinds["documents"] / r.total)
        return out("chameleon", max(r.hours) / r.total)


def badges(r: dict) -> list[dict]:
    """Trophies earned, five at most, each with the figure that earns it."""
    f, w = r["files"] or defaultdict(lambda: None), r["web"] or defaultdict(lambda: None)
    images = next((k["count"] for k in f["kinds"] or [] if k["key"] == "images"), 0)
    rules = [
        ("marathon", (f["streak"] or {}).get("days", 0), 14),
        ("archaeologist", (f["oldest"] or {}).get("years", 0), 5),
        ("perfectionist", (f["names"] or {}).get("count", 0), 20),
        ("sniper", (f["shots"] or {}).get("count", 0), 50),
        ("explorer", w["distinct"] or 0, 150),
        ("heavy", f["bytes"] or 0, 50_000_000_000),
        ("photographer", images, 1000),
        ("collector", f["total"] or 0, 5000),
        ("regular", f["activeDays"] or 0, 200),
    ]
    return [{"key": key, "value": value} for key, value, least in rules if value >= least][:5]
