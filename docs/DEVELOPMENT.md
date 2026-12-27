# Development guide

How to run the application, how the code is laid out, and what the GitHub Actions
expect.

## Running it

Python 3.11 or later.

```
pip install -r requirements.txt -r requirements-dev.txt
cd src
python -m wrappedpc             # native window
python -m wrappedpc --browser   # in the default browser
```

"Try the demo" on the first screen shows every card with made-up data.

## Layout

| Path | Purpose |
| --- | --- |
| `src/` | Application code (Python, HTML/CSS/JS) |
| `tests/` | Tests, in files named `test_*.py` |
| `assets/` | Images, README screenshots |
| `docs/` | Documentation |
| `requirements.txt` | Dependencies of the application |
| `requirements-dev.txt` | Extra tools for tests and builds |
| `packaging/build.py` | Build script (see below) |

In `src/wrappedpc/`:

| File | Purpose |
| --- | --- |
| `files.py`, `history.py` | Read the folders and the browser histories |
| `stats.py` | Turns what was read into the numbers on the cards. Unknown means `None`, and the card is hidden |
| `demo.py` | Made-up data, passed through the same calculations |
| `server.py` | Links them to the interface, on this computer only |
| `web/cards.js` | The story: every card, chapter and guess, with its sounds |
| `web/scenes.js` | Drawings used by both the cards and the pictures to share |
| `web/picture.js` | The pictures to share: the summary, and one per card. Names only with consent |
| `web/sound.js` | Music and sounds, computed on the spot: there is no audio file |
| `web/motion.js`, `web/art.js` | Animations and drawings |
| `web/app.js` | Screens and controls |
| `web/lang/*.json` | Every text, one file per language, all with the same keys |
| `web/i18n.js` | List of languages, and how each writes numbers, dates and hours |
| `web/stamp.js` | Draws the trails on the graphics card, or without it when there is none |
| `web/air.js` | Background glow, light spill and grain |

A card's `draw(x, T, s)` must settle into a readable picture when `s` is large:
people who ask their system for less motion see that picture straight away.

## Requirements

- Windows and macOS, in the seven languages of `web/lang`; both READMEs in step.
- User data is processed locally and never sent anywhere.
- The interface must not load remote files (fonts, scripts, images): bundle them.
- No real personal data in code, tests, logs or screenshots.

## Tests

`.github/workflows/tests.yml` runs on every push to `main` and every pull request,
on Windows and macOS with Python 3.13.

It installs the two requirements files, then runs `python -m pytest`. `src/` is on
the Python path.

## Builds and releases

`.github/workflows/release.yml` runs on a version tag such as `v1.0.0`. It runs the
tests and then `python packaging/build.py` on each system. The script uses
PyInstaller, starts the packaged program once to check it, and must:

- write the finished files to `dist/release/`, as `.exe`, `.zip`, `.dmg` or `.pkg`;
- put `windows` or `macos` in each file name, for example
  `Wrapped-PC-2026-windows.exe`;
- put a macOS `.app` inside a `.zip` or `.dmg`, since it is a folder;
- exit with an error if the build fails.

The variable `APP_VERSION` holds the tag name, or `dev` for a manual run.

The files, a `SHA256SUMS.txt` and the text of `packaging/release-notes.md` are then attached to a **draft** release, which a
person must review and publish. Running the workflow by hand from the Actions tab
only builds the files, unless a version is typed: it then prepares the same draft, and
the tag is created when the draft is published.

**Do not create a tag or a release without the owner's agreement.**

The builds are not signed, so Windows and macOS may warn users when they open them.
`macos-latest` builds for Apple silicon and `macos-15-intel` for Intel Macs.
