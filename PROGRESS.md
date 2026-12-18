# Progress

## 2026-12-18 — Web-first browser product slice

- Audited the existing Python/PySide6 Windows application before adding a separate Next.js/React/TypeScript browser package; the desktop app and its camera-independent ink core remain in place.
- Added the public Likhio landing page, local-first workspace, temporary guest boards, Canvas 2D whiteboard tools, local autosave, undo/redo, `.likhio` and PNG export, presentation mode, and a responsive branded shell.
- Added browser Air Writing using MediaPipe Tasks Vision and a same-origin Web Worker. Camera access is explicit; frame bitmaps remain local and are not uploaded. The browser uses the shared board coordinate transform and adaptive filter.
- Extended the shared `.likhio` schema additively for sticky-note display fields and documented desktop/browser compatibility in `docs/BOARD_FORMAT.md`.
- Authentication, team/cloud storage, synchronization, real-time collaboration, full marketing pages, and production distribution remain unimplemented. Browser camera hardware validation and representative browser performance measurements remain outstanding.
- Verification passed: web lint and TypeScript checks, 6 browser-engine unit tests, the optimized Next.js production build, and npm dependency audit (0 vulnerabilities); the desktop Python suite passed all 25 tests.
- Visual browser check passed on desktop and 390 px mobile widths. A real pen stroke appeared on the canvas, undo removed it, local board state appeared in the guest workspace, and the temporary board was moved to recoverable Trash. Browser console had no errors. The physical webcam was not activated or tested.

## 2026-12-18 — Likhio branding and desktop workspace

- Adopted the supplied lowercase Likhio logo and Mist & Lagoon system; bundled Manrope, Inter, and Hind Siliguri with their font notices.
- Added a PySide6 canvas-first Windows workspace around the existing Python ink and MediaPipe core.
- Added vector pen/pencil/highlighter/eraser/shape/text tools, selection, pan, undo/redo, per-board backgrounds and patterns, PNG/PDF export, .likhio files, local recovery save, English/Bengali UI, and independent light/dark chrome.
- Integrated a local QThread camera worker, live preview, gesture/status display, and guided four-area calibration save. Camera starts only from the user action; stop closes it.
- Updated the PyInstaller/Inno Setup configuration for the Qt app, fonts, logo, model, and dependency-free end-user install.
- Added Qt offscreen tests for drawing, history, local project round-trip, theme/paper separation, and PNG/PDF export. Results are in TEST_REPORT.md.

## 2026-12-18 — Milestone 1: expanding canvas and vector engine

- Replaced the fixed-feeling 100,000-unit board with a scene extent that expands ahead of the viewport during pan, zoom, and resize.
- Added a shared floating-point world/viewport mapper. Mouse drawing and normalized Air Pen input now map through the same active view transform, including after pan and zoom.
- Added continuous pixel-delta and wheel-notch navigation, cursor-anchored Ctrl+wheel zoom, Space+drag pan, and middle-button pan.
- Set a measured Qt BSP spatial index depth of 12 and added a repeatable synthetic benchmark for 1,000, 5,000, and 10,000 scene objects.
- Added the feature audit, milestone roadmap, canvas engine note, and benchmark/test records. Remaining scope is tracked per feature rather than implied complete.
- Verified with 24 automated tests and synthetic offscreen query/render benchmarks; this host's timings do not establish low-end laptop performance.
- Captured UI and built the bundled Windows installer; see `TEST_REPORT.md` for artifact sizes and installer smoke result.

## Prototype limitations

- No real webcam/user-session test or representative Bengali/English handwriting study has been run on this machine.
- No 60 FPS, 30–60 FPS, under-80 ms, or accuracy target is claimed.
- The setup is unsigned. Qt and all runtime dependency notices still need a full commercial distribution review.
- Image/PDF import, multiple pages, OCR, sharing, accounts, subscriptions, website, and commercial operations are not implemented.
- Milestone 2 object transforms, collaboration, classroom tools, and advanced AI features remain planned.
