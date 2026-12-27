import ast
import http.client
import json
import re
import time
from pathlib import Path

import pytest

import wrappedpc
from wrappedpc import history, system
from wrappedpc.server import App

ROOT = Path(wrappedpc.__file__).parent


@pytest.fixture
def app():
    a = App()
    yield a
    a.close()


def call(app, path, body=b"{}", token=None, host=None, method="POST"):
    c = http.client.HTTPConnection("127.0.0.1", app.port, timeout=10)
    c.request(method, path, body if method == "POST" else None,
              {"X-Token": app.token if token is None else token, "Host": host or f"127.0.0.1:{app.port}"})
    r = c.getresponse()
    return r.status, r.read(), r


def test_language():
    assert [system.pick_language(x) for x in ("fr_CA.UTF-8", "FR-fr", "en_US", "de-AT", "pt_BR", "ja", "", None)] == ["fr", "fr", "en", "de", "pt", "en", "en", "en"]


def test_only_this_program_can_ask(app):
    assert app.http.server_address[0] == "127.0.0.1"
    assert call(app, "/api/boot", token="")[0] == 403
    assert call(app, "/api/boot", host="evil.example")[0] == 403
    assert call(app, "/api/boot")[0] == 200
    assert call(app, "/api/close")[0] == 404          # internal method, not an action


def test_pages_forbid_the_network(app):
    status, _, r = call(app, "/", method="GET")
    assert status == 200 and "default-src 'none'" in r.getheader("Content-Security-Policy")
    assert call(app, "/../server.py", method="GET")[0] == 404
    assert call(app, "/%2e%2e/server.py", method="GET")[0] == 404


def test_full_analysis(app, tmp_path, monkeypatch):
    monkeypatch.setattr(history, "roots", lambda: {b: [] for b in history.BROWSERS})
    (tmp_path / "a.pdf").write_text("x")
    body = json.dumps({"folders": [str(tmp_path)], "browsers": ["edge"]}).encode()
    assert json.loads(call(app, "/api/analyze", body)[1])["ok"]
    for _ in range(100):
        s = json.loads(call(app, "/api/status")[1])
        if s["result"] or s["error"]:
            break
        time.sleep(.05)
    assert s["result"]["problems"] == [{"code": "browser_missing", "name": "edge"}]
    assert not s["result"]["demo"]


def test_save_refuses_anything_but_png(app):
    assert json.loads(call(app, "/api/save", b"MZ...")[1]) == {"saved": False, "error": True}


def test_no_network_code():
    """No module able to reach the Internet, except the local self-check, and no outside address in the pages."""
    for f in ROOT.rglob("*.py"):
        names = {n.name for x in ast.walk(ast.parse(f.read_text("utf-8"))) if isinstance(x, ast.Import) for n in x.names}
        names |= {x.module for x in ast.walk(ast.parse(f.read_text("utf-8"))) if isinstance(x, ast.ImportFrom) and x.module}
        allowed = {"urllib.request"} if f.name == "__main__.py" else set()
        assert not (names & {"socket", "requests", "http.client", "urllib.request", "ftplib", "smtplib"}) - allowed, f
    for f in [*ROOT.glob("web/*.js"), *ROOT.glob("web/*.html"), *ROOT.glob("web/*.css")]:
        assert not re.findall(r"(?:https?:)?//[a-z0-9-]+\.[a-z]{2,}", f.read_text("utf-8")), f


def test_every_text_exists_in_every_language():
    listed = re.findall(r"^  (\w\w): \{name:", (ROOT / "web/i18n.js").read_text("utf-8"), re.M)
    assert sorted(listed) == sorted(system.LANGUAGES) == sorted(f.stem for f in ROOT.glob("web/lang/*.json"))
    texts = {code: json.loads((ROOT / f"web/lang/{code}.json").read_text("utf-8")) for code in listed}
    en = texts["en"]
    for code, words in texts.items():
        assert words.keys() == en.keys(), code
        for k in en:
            assert set(re.findall(r"\{(\w+)\}", words[k])) == set(re.findall(r"\{(\w+)\}", en[k])), (code, k)
            assert words[k].strip(), (code, k)
    used = set(re.findall(r"\bt\('([\w.]+)'", "".join(f.read_text("utf-8") for f in ROOT.glob("web/*.js"))))
    used |= set(re.findall(r'data-t="([\w.]+)"', (ROOT / "web/index.html").read_text("utf-8")))
    assert used <= en.keys(), used - en.keys()


def test_shared_pictures_never_show_a_name_without_consent():
    source = (ROOT / "web/picture.js").read_text(encoding="utf-8")
    summary = source[source.index("export function drawSummary"):].split("\n}\n")[0]
    for field in ("biggest", "oldest", "names", "folder(", "crush", "dayNight", "f.folder"):
        assert field not in summary
    cards = source[source.index("const PICTURES"):source.index("export const secretOf")]
    for line in cards.splitlines():
        if re.search(r"\.name\b|\.host\b|names\.best", line):
            assert re.search(r"\bshow( && f\.names\.best)? \?|show\) => show \?", line), line
    assert "show ? named(x, host" in cards and cards.count("dayNight.") == 2


def test_each_picture_gets_its_own_file_name():
    from wrappedpc.server import App, PNG
    app = App()
    try:
        assert app.save(PNG, "record")["download"] == "wrapped-pc-2026-record.png"
        assert app.save(PNG, "../x")["download"] == app.save(PNG)["download"] == "wrapped-pc-2026.png"
    finally:
        app.close()
