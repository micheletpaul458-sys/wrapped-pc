# Development guide

The application is not written yet. This page describes what the repository and
its GitHub Actions expect, so that code can be added without editing the workflows.

## Layout

| Path | Purpose |
| --- | --- |
| `src/` | Application code (Python, HTML/CSS/JS) |
| `tests/` | Tests, in files named `test_*.py` |
| `assets/` | Images, README screenshots |
| `docs/` | Documentation |
| `requirements.txt` | Dependencies of the application (to create if needed) |
| `requirements-dev.txt` | Extra tools for tests and builds (to create if needed) |
| `packaging/build.py` | Build script (to create, see below) |

## Requirements

- Windows and macOS, English and French.
- User data is processed locally and never sent anywhere.
- The interface must not load remote files (fonts, scripts, images): bundle them.
- No real personal data in code, tests, logs or screenshots.

## Tests

`.github/workflows/tests.yml` runs on every push to `main` and every pull request,
on Windows and macOS with Python 3.13.

- While `tests/` holds no `test_*.py` file, it says so and succeeds.
- After that, it installs the two requirements files if present, then pytest, and
  runs `python -m pytest`. `src/` is on the Python path.

## Builds and releases

`.github/workflows/release.yml` runs on a version tag such as `v1.0.0`. While
`packaging/build.py` does not exist, it says so and succeeds without publishing.

Once the script exists, the workflow runs the tests and then
`python packaging/build.py` on each system. The packaging tool is free to choose;
put it in `requirements-dev.txt`. The script must:

- write the finished files to `dist/release/`, as `.exe`, `.zip`, `.dmg` or `.pkg`;
- put `windows` or `macos` in each file name, for example
  `pc-year-recap-windows.zip`;
- put a macOS `.app` inside a `.zip` or `.dmg`, since it is a folder;
- exit with an error if the build fails.

The variable `APP_VERSION` holds the tag name, or `dev` for a manual run.

The files and a `SHA256SUMS.txt` are then attached to a **draft** release, which a
person must review and publish. Running the workflow by hand from the Actions tab
builds the files without creating any release: use it to try a build before tagging.

**Do not create a tag or a release without the owner's agreement.**

The builds are not signed, so Windows and macOS may warn users when they open them.
The `macos-latest` runner builds for Apple silicon; Intel Macs need a decision.
