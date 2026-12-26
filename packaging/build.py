"""Builds the program for the current system, checks that it starts, and leaves it in dist/release/."""
import platform
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST, OUT = ROOT / "dist", ROOT / "dist/release"
NAME = "Wrapped PC 2026"

shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir(parents=True)
subprocess.run([sys.executable, "-m", "PyInstaller", "--noconfirm", str(ROOT / "packaging/wrapped.spec")], cwd=ROOT, check=True)

program = {"win32": DIST / f"{NAME}.exe", "darwin": DIST / f"{NAME}.app/Contents/MacOS/{NAME}"}.get(sys.platform, DIST / NAME)
subprocess.run([str(program), "--check"], timeout=180, check=True)   # the packaged program answers
print("Self-check passed")

if sys.platform == "win32":
    shutil.copy2(program, OUT / "Wrapped-PC-2026-windows.exe")
elif sys.platform == "darwin":
    chip = "apple-silicon" if platform.machine() == "arm64" else "intel"
    # ditto keeps the links and permissions an .app needs
    subprocess.run(["ditto", "-c", "-k", "--keepParent", str(DIST / f"{NAME}.app"), str(OUT / f"Wrapped-PC-2026-macos-{chip}.zip")], check=True)
else:
    shutil.copy2(program, OUT / "wrapped-pc-2026-linux")
print(*OUT.iterdir(), sep="\n")
