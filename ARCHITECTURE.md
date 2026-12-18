# Architecture

## Current prototype

The project keeps the existing camera-independent Python core in src/airpen. It accepts a timestamped HandObservation with 21 normalized landmarks, handedness, and confidence; classifies gestures; maps the fingertip through a local profile; filters motion; and emits explicit stroke start, point, and end events. Tracking loss ends a stroke so a returning hand cannot connect unrelated marks.

The Likhio desktop shell is in src/likhio and uses PySide6/Qt Widgets to preserve the working Python core and keep vision in-process. camera.py owns the local OpenCV/MediaPipe worker and sends copied preview frames and typed core events to the UI. board.py owns the world-space paper scene, vector strokes, shapes, text, tools, zoom, and undo commands. project.py stores versioned local .likhio files. workspace.py owns theme, language, camera lifecycle, recovery save, export, and controls.

The camera only opens after the user selects Start Air Pen. Frames are used in memory and discarded; they are not recorded or uploaded. Calibration is stored under the user's local app data folder. The board file stores paper settings and ink separately, and app light/dark appearance is a separate user setting.

## Desktop stack choice

This vertical slice uses Python 3.11+ with PySide6 6.10.1. The repository already contained a Python CV/core and PyInstaller installer, but no desktop UI or .NET SDK. Reusing the current runtime avoids a rewrite or cross-process bridge. It adds Qt desktop libraries to the installer and introduces Qt for Python's LGPLv3/GPLv3 or commercial licensing terms; distribution review remains required. The core APIs remain independent so a native C++ or C# shell can be evaluated later against recorded landmarks and real-device latency.

MediaPipe Tasks already runs its local CPU/XNNPACK inference through native LiteRT. A second C++ tracking/ink implementation is deferred until capture-to-render profiling on supported hardware demonstrates a bottleneck. Python filter/spline timings from generated traces are documented in TEST_REPORT.md; they do not establish full application performance.

## Boundaries

- Vision adapter: camera lifecycle, frame preprocessing, local inference, selection of the active hand, and conversion to normalized landmarks.
- Gesture and ink core: gesture thresholds, temporal validation, calibration mapping, smoothing, interpolation, and stroke boundaries; independent of Qt and camera devices.
- Whiteboard model: vector scene items, tools, history, per-board paper, local persistence, and export.
- Desktop shell: camera controls, themes, localization, accessibility, dialogs, and settings.
- Cloud services: deferred. Basic writing does not require an account.

## Product limitations

This is a prototype, not a production-ready commercial release. It does not yet include collaboration, account/payment flows, page navigation, image/PDF import, handwriting recognition, crash recovery verification, signed updates, or complete release license notices. Bengali and English are supported as freeform strokes, not language recognition. Hardware, privacy, security, and packaging reviews still need to close before distribution.
