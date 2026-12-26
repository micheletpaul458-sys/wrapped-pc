import os
import sys
from datetime import datetime

import pytest

from wrappedpc import files
from wrappedpc.stats import Stats

T = datetime(2026, 5, 4, 15).timestamp()
OLD = datetime(2019, 5, 4).timestamp()


def make(path, ts=T):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("x")
    os.utime(path, (ts, ts))


@pytest.fixture
def no_birth(monkeypatch):
    monkeypatch.setattr(files, "birth_time", lambda st: None)


def scan(*folders):
    s = Stats(datetime(2026, 12, 20).timestamp())
    problems = files.scan([str(f) for f in folders], s)
    return s.result()["files"], problems


def test_scan(tmp_path, no_birth):
    make(tmp_path / "été" / "photo.JPG")
    make(tmp_path / "rapport.pdf")
    make(tmp_path / "sans extension")
    make(tmp_path / "ancien.pdf", OLD)
    for ignored in (".cache/a.jpg", "node_modules/a.js", "Truc.app/a.png", "desktop.ini", "~$rapport.docx", ".DS_Store"):
        make(tmp_path / ignored)
    result, problems = scan(tmp_path, tmp_path / "été", tmp_path)   # nested and repeated: counted once
    assert problems == []
    assert {k["key"]: k["count"] for k in result["kinds"]} == {"images": 1, "documents": 1, "other": 1}


def test_similar_names_are_not_nested(tmp_path, no_birth):
    make(tmp_path / "Docs" / "a.pdf")
    make(tmp_path / "Docs2" / "b.pdf")
    assert scan(tmp_path / "Docs", tmp_path / "Docs2")[0]["total"] == 2


@pytest.mark.skipif(sys.platform == "win32", reason="links need special rights on Windows")
def test_links_are_not_followed(tmp_path, no_birth):
    make(tmp_path / "out" / "a.pdf")
    (tmp_path / "in").mkdir()
    (tmp_path / "in" / "loop").symlink_to(tmp_path / "in")
    (tmp_path / "in" / "file.pdf").symlink_to(tmp_path / "out" / "a.pdf")
    assert scan(tmp_path / "in") == (None, [])


def test_missing_folder_is_reported(tmp_path):
    assert scan(tmp_path / "rien")[1] == [{"code": "folder_missing", "name": "rien"}]


def test_nothing_is_changed(tmp_path):
    make(tmp_path / "a.pdf")
    before = [(p.name, p.stat().st_mtime_ns, p.stat().st_size) for p in tmp_path.rglob("*")]
    scan(tmp_path)
    assert before == [(p.name, p.stat().st_mtime_ns, p.stat().st_size) for p in tmp_path.rglob("*")]
