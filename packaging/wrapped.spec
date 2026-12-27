# Windows: one .exe file. macOS: one .app. Used by build.py.
import os
import re
import sys
from importlib.metadata import distributions
from pathlib import Path

ROOT = Path(SPECPATH).parent
SRC = ROOT / "src"
sys.path.insert(0, str(SRC))
from wrappedpc import APP_NAME, __version__

TAG = os.environ.get("APP_VERSION", "dev")
VERSION = TAG[1:] if TAG.startswith("v") else __version__
MAC = sys.platform == "darwin"
# the licences of the libraries included in the program go with it
LICENSES = [(str(f.locate()), f"licenses/{d.name}") for d in distributions() for f in d.files or []
            if re.match(r"(LICEN[CS]E|COPYING|NOTICE)", f.name, re.I) and f.suffix not in (".py", ".pyc") and f.locate().is_file()]
a = Analysis([str(SRC / "wrappedpc/__main__.py")], pathex=[str(SRC)],
             datas=[(str(SRC / "wrappedpc/web"), "wrappedpc/web"), (str(ROOT / "LICENSE"), "."), *LICENSES],
             excludes=["tkinter", "PIL", "pytest"])
pyz = PYZ(a.pure)
if MAC:
    exe = EXE(pyz, a.scripts, exclude_binaries=True, name=APP_NAME, console=False, upx=False)
    WHY = "Pour compter tes fichiers de 2026. / To count your 2026 files."
    app = BUNDLE(COLLECT(exe, a.binaries, a.datas, upx=False, name=APP_NAME), name=f"{APP_NAME}.app",
                 icon=str(ROOT / "packaging/icon.icns"), bundle_identifier="app.wrappedpc.y2026", version=VERSION,
                 info_plist={"NSPrincipalClass": "NSApplication", "NSHighResolutionCapable": True,
                             "CFBundleLocalizations": ["en", "fr"],
                             "NSDocumentsFolderUsageDescription": WHY, "NSDesktopFolderUsageDescription": WHY,
                             "NSDownloadsFolderUsageDescription": WHY, "NSRemovableVolumesUsageDescription": WHY,
                             "NSNetworkVolumesUsageDescription": WHY})
else:
    exe = EXE(pyz, a.scripts, a.binaries, a.datas, name=APP_NAME, console=False, upx=False,
              icon=str(ROOT / "packaging/icon.ico"))
