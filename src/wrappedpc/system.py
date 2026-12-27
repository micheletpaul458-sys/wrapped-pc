"""What depends on the operating system: language and the usual folders."""
from __future__ import annotations

import locale
import os
import subprocess
import sys
from pathlib import Path

FOLDERS = ("documents", "pictures", "desktop", "downloads")
WINDOWS_IDS = {"documents": "FDD39AD0-238F-46AF-ADB4-6C85480369C7", "pictures": "33E28130-4E1E-4676-835A-98395C3BC3BB",
               "desktop": "B4BFCC3A-DB2C-424C-B029-7FE99A87C641", "downloads": "374DE290-123F-4565-9164-39C4925E467B"}
NAMES = {"documents": "Documents", "pictures": "Pictures", "desktop": "Desktop", "downloads": "Downloads"}


LANGUAGES = ("en", "fr", "es", "pt", "de", "it", "nl")


def pick_language(tag: str | None) -> str:
    code = (tag or "").lower()[:2]
    return code if code in LANGUAGES else "en"


def _system_tag() -> str | None:
    if sys.platform == "win32":
        import ctypes
        return locale.windows_locale.get(ctypes.windll.kernel32.GetUserDefaultUILanguage())
    if sys.platform == "darwin":
        out = subprocess.run(["/usr/bin/defaults", "read", "-g", "AppleLanguages"], capture_output=True, text=True, timeout=5)
        return out.stdout.strip("( \n\t\"").split('"')[0].split(",")[0]
    return next((os.environ[k] for k in ("LC_ALL", "LC_MESSAGES", "LANG") if os.environ.get(k)), None)


def language() -> str:
    try:
        return pick_language(_system_tag())
    except Exception:  # an unreadable setting must never stop the program
        return "en"


def _windows_folder(guid: str) -> str:
    """Asks Windows, because OneDrive or the user may have moved the folder."""
    import ctypes
    import uuid
    raw = (ctypes.c_ubyte * 16).from_buffer_copy(uuid.UUID(guid).bytes_le)
    out = ctypes.c_wchar_p()
    if ctypes.windll.shell32.SHGetKnownFolderPath(ctypes.byref(raw), 0, None, ctypes.byref(out)):
        raise OSError(guid)
    try:
        return out.value or ""
    finally:
        ctypes.windll.ole32.CoTaskMemFree(out)


def _linux_folder(key: str) -> str:
    var = {"documents": "DOCUMENTS", "pictures": "PICTURES", "desktop": "DESKTOP", "downloads": "DOWNLOAD"}[key]
    config = Path.home() / ".config/user-dirs.dirs"
    for line in config.read_text().splitlines():
        if line.startswith(f"XDG_{var}_DIR="):
            return line.split("=", 1)[1].strip('"').replace("$HOME", str(Path.home()))
    raise OSError(key)


def usual_folders() -> list[dict]:
    """The four usual folders that exist on this computer."""
    found = []
    for key in FOLDERS:
        path = str(Path.home() / NAMES[key])
        try:
            path = {"win32": lambda: _windows_folder(WINDOWS_IDS[key]), "linux": lambda: _linux_folder(key)
                    }.get(sys.platform, lambda: path)() or path
        except (OSError, AttributeError):
            pass
        if os.path.isdir(path):
            found.append({"key": key, "path": path})
    return found
