"""Starts the program: a native window, or the default browser when no window is available."""
from __future__ import annotations

import argparse
import os
import sys
import time
import webbrowser

if __package__ in (None, ""):  # started by PyInstaller
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from wrappedpc import APP_NAME, history  # noqa: E402
from wrappedpc.server import App  # noqa: E402

IDLE_LIMIT = 180  # seconds without news from the browser tab before stopping


def open_window(app: App) -> bool:
    """Shows the native window until it is closed. False if this computer cannot show one."""
    # Tells the Windows engine not to use the network on its own account.
    os.environ.setdefault("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
                          "--disable-background-networking --disable-component-update --disable-sync --no-pings")
    try:
        import webview
        if sys.platform == "win32":
            from webview.platforms import winforms
            if winforms.renderer != "edgechromium":
                return False  # Internet Explorer engine: too old for this interface
        window = webview.create_window(APP_NAME, app.url, width=1280, height=760, min_size=(1000, 680),
                                       background_color="#07070B")
        app.window = window
        webview.start()
        return True
    except Exception:
        app.window = None
        return False


def main() -> None:
    parser = argparse.ArgumentParser(prog="wrappedpc", description="Your year 2026 on your computer.")
    parser.add_argument("--browser", action="store_true", help="use the default browser instead of a window")
    parser.add_argument("--no-open", action="store_true", help="only print the address (for tests)")
    parser.add_argument("--check", action="store_true", help="start, answer once, and stop (for packaging tests)")
    args = parser.parse_args()

    history.remove_leftovers()
    app = App()
    try:
        if args.check:
            sys.exit(check(app))
        if args.no_open:
            print(app.url, flush=True)
        elif args.browser or not open_window(app):
            app.last_seen = time.time()
            webbrowser.open(app.url)
        else:
            return
        while not app.quit.wait(1):
            if not args.no_open and time.time() - app.last_seen > IDLE_LIMIT:
                break
    except KeyboardInterrupt:
        pass
    finally:
        app.close()


def check(app: App) -> int:
    """Proves that a packaged build holds its pages, fonts, history reader and window library."""
    import urllib.request
    import webview  # noqa: F401
    base = f"http://127.0.0.1:{app.port}/"
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for name in ("index.html", "app.js", "lang/es.json", "fonts/anybody-latin.woff2"):
        if opener.open(base + name, timeout=10).status != 200:
            return 1
    request = urllib.request.Request(base + "api/demo", b"{}", {"X-Token": app.token})
    if b'"owl"' not in opener.open(request, timeout=30).read():
        return 1
    app.boot({})
    if sys.platform == "win32":
        from webview.platforms import winforms  # noqa: F401
    if sys.platform == "darwin":
        from webview.platforms import cocoa  # noqa: F401
    return 0


if __name__ == "__main__":
    main()
