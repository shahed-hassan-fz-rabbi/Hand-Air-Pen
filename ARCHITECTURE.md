# Architecture

## Current prototype

The project keeps the existing camera-independent Python core in src/airpen. It accepts a timestamped HandObservation with 21 normalized landmarks, handedness, and confidence; classifies gestures; maps the fingertip through a local profile; filters motion; and emits explicit stroke start, point, and end events. Tracking loss ends a stroke so a returning hand cannot connect unrelated marks.

The Likhio desktop shell is in src/likhio and uses PySide6/Qt Widgets to preserve the working Python core and keep vision in-process. camera.py owns the local OpenCV/MediaPipe worker and sends copied preview frames and typed core events to the UI. board.py owns the world-space paper scene, vector strokes, shapes, text, tools, zoom, and undo commands. project.py stores versioned local .likhio files. workspace.py owns theme, language, camera lifecycle, recovery save, export, and controls.

The camera only opens after the user selects Start Air Pen. Frames are used in memory and discarded; they are not recorded or uploaded. Calibration is stored under the user's local app data folder. The board file stores paper settings and ink separately, and app light/dark appearance is a separate user setting.

## Web-first product slice

The browser product is a separate Next.js App Router package in `web/`, so the existing Windows desktop app remains intact. Shared visual tokens, logo, Manrope/Hind Siliguri fonts, and Lucide icons are local web assets. The browser whiteboard uses a Canvas 2D renderer, floating-point screen/world transforms, pointer events, viewport culling, IndexedDB guest storage, and local `.likhio`/PNG export. This is the first functional browser product slice, not a complete SaaS backend.

`web/src/lib/board-document.ts` is the web boundary for the version 1 `likhio-board` document. Python desktop and web exchange the same JSON project shape; optional sticky-note display fields are additive and older desktop builds treat them as plain text. `docs/BOARD_FORMAT.md` records this contract. Browser-only records such as favorites and trash state remain in IndexedDB and are not part of the interoperable file.

Browser Air Writing lives behind a MediaPipe Tasks Vision worker adapter. The browser requests camera access only after an explicit Start action, sends transferable frame bitmaps to a same-origin worker for local CPU inference, and keeps the resulting normalized fingertip coordinates in the canvas's existing screen-to-world transform. The web app has no webcam-frame upload path. Local model/WASM assets are prepared from pinned dependencies and the repository model; model provenance and license review remain a distribution gate. Browser camera behavior has not been verified on physical hardware.

The current browser workspace is single-user and offline-first. IndexedDB autosave and local project import/export do not provide cross-device sync, login, cloud storage, CRDT conflict resolution, sharing roles, comments, or billing. The UI and package boundaries leave room for those services, but no backend is claimed.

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
