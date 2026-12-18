# Testing strategy

## Core algorithm

- Unit test landmark geometry, confidence rejection, transitions, calibration, timestamp behavior, smoothing, and stroke separation.
- Replay recorded landmark sequences with known gesture labels and expected pen-up/down intervals.
- Compare One Euro, EMA, Kalman, and spline/resampling variants using endpoint lag, path deviation, corner retention, jitter, and small-mark/dot retention.
- Run `$env:PYTHONPATH = "src"` followed by `python benchmarks/compare_ink.py` for a deterministic synthetic comparison of path error, residual jitter, and median filter/interpolation cost; do not use it as a substitute for recorded writing sessions.
- Keep training/tuning clips separate from held-out evaluation clips; include left/right hands, speed changes, Bengali and English writing, occlusion, and varied backgrounds.

## Application and release

- Integration test camera start/stop, permission/error handling, app suspension, recovery, local save/reopen, export, undo/redo, and memory over long sessions.
- UI test keyboard operation, screen scaling, localization overflow, high contrast, reduced motion, and accessible names.
- Exercise low light and common webcams on low/mid-range Windows hardware; measure full capture-to-render latency and sustained FPS.
- Validate installer, uninstaller, update signatures, crash recovery, dependency/model notices, privacy behavior, and third-party licenses before release.

## Current coverage

The Python core has synthetic unit tests. The packaged executable and installer have startup/model-load and install/uninstall smoke checks; no representative user dataset, physical webcam, or security test exists yet. See [TEST_REPORT.md](../TEST_REPORT.md).
