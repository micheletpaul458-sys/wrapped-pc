"""Walks the chosen folders. Reads names, sizes and dates only; never opens a file."""
from __future__ import annotations

import os
import stat
import sys
from typing import Callable, Iterable

from .stats import Stats

KINDS = {
    "images": "jpg jpeg jpe png gif webp heic heif avif bmp tif tiff svg raw cr2 cr3 nef arw dng orf rw2 psd ai ico xcf",
    "videos": "mp4 mov avi mkv webm m4v wmv flv mpg mpeg 3gp mts m2ts",
    "audio": "mp3 wav flac m4a aac ogg oga opus wma aif aiff mid midi",
    "documents": "pdf doc docx odt rtf txt md pages xls xlsx xlsm ods csv tsv numbers ppt pptx odp key epub mobi tex",
    "archives": "zip rar 7z tar gz bz2 xz tgz iso dmg",
    "code": "py js ts jsx tsx html htm css scss java c h cpp cs go rs php rb swift kt sh ps1 bat sql json xml yml yaml ipynb",
}
KIND_OF = {ext: kind for kind, exts in KINDS.items() for ext in exts.split()}
SKIP_FILES = {"desktop.ini", "thumbs.db", "ntuser.dat"}
SKIP_DIRS = {"node_modules", "__pycache__", "venv", "$recycle.bin", "system volume information"}
# macOS shows these folders as single items; their contents are not the person's own files.
SKIP_PACKAGES = (".app", ".photoslibrary", ".musiclibrary", ".tvlibrary", ".imovielibrary", ".fcpbundle", ".bundle")
HIDDEN = getattr(stat, "FILE_ATTRIBUTE_HIDDEN", 2) | getattr(stat, "FILE_ATTRIBUTE_SYSTEM", 4)
REPARSE = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 1024)


def kind_of(name: str) -> str:
    return KIND_OF.get(os.path.splitext(name)[1][1:].lower(), "other")


def birth_time(st: os.stat_result) -> float | None:
    """Creation date where the system records it (Windows, macOS); None elsewhere."""
    born = getattr(st, "st_birthtime", None)
    if born is None and sys.platform == "win32":
        born = st.st_ctime
    return born


def without_nested(folders: Iterable[str]) -> list[str]:
    """Drops duplicates and folders already inside another one, so nothing counts twice."""
    real = sorted({os.path.realpath(f) for f in folders}, key=len)
    kept: list[str] = []
    for path in real:
        norm = os.path.normcase(path)
        if not any(norm == os.path.normcase(k) or norm.startswith(os.path.normcase(k).rstrip(os.sep) + os.sep)
                   for k in kept):
            kept.append(path)
    return kept


def scan(folders: Iterable[str], stats: Stats, seen: Callable[[int], None] = lambda n: None,
         cancelled: Callable[[], bool] = lambda: False) -> list[dict]:
    """Feeds `stats`; returns the chosen folders that could not be read."""
    problems, count = [], 0
    for root in without_nested(folders):
        stack = [root]
        while stack:
            if cancelled():
                return problems
            current = stack.pop()
            try:
                entries = os.scandir(current)
            except OSError as e:
                if current == root:
                    code = "folder_missing" if isinstance(e, FileNotFoundError) else "folder_denied"
                    problems.append({"code": code, "name": os.path.basename(root) or root})
                continue
            with entries:
                while True:
                    try:
                        entry = next(entries, None)
                    except OSError:
                        break
                    if entry is None:
                        break
                    name = entry.name.lower()
                    if name.startswith((".", "~$")) or name in SKIP_FILES:
                        continue
                    try:
                        if entry.is_symlink():
                            continue
                        st = entry.stat(follow_symlinks=False)
                        attrs = getattr(st, "st_file_attributes", 0)
                        if attrs & HIDDEN:
                            continue
                        if entry.is_dir(follow_symlinks=False):
                            # Junctions are links on Windows; cloud folders (OneDrive) are not.
                            junction = attrs & REPARSE and getattr(entry, "is_junction", lambda: False)()
                            if not junction and name not in SKIP_DIRS and not name.endswith(SKIP_PACKAGES):
                                stack.append(entry.path)
                        elif entry.is_file(follow_symlinks=False):
                            stats.add_file(kind_of(name), st.st_mtime, birth_time(st), st.st_size, entry.name,
                                           current, os.path.basename(current) or current)
                            count += 1
                            if count % 50 == 0:
                                seen(count)
                    except OSError:
                        continue
    seen(count)
    return problems
