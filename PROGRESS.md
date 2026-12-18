# Progress

## 2026-12-18 — Likhio branding and desktop workspace

- Adopted the supplied lowercase Likhio logo and Mist & Lagoon system; bundled Manrope, Inter, and Hind Siliguri with their font notices.
- Added a PySide6 canvas-first Windows workspace around the existing Python ink and MediaPipe core.
- Added vector pen/pencil/highlighter/eraser/shape/text tools, selection, pan, undo/redo, per-board backgrounds and patterns, PNG/PDF export, .likhio files, local recovery save, English/Bengali UI, and independent light/dark chrome.
- Integrated a local QThread camera worker, live preview, gesture/status display, and guided four-area calibration save. Camera starts only from the user action; stop closes it.
- Updated the PyInstaller/Inno Setup configuration for the Qt app, fonts, logo, model, and dependency-free end-user install.
- Added Qt offscreen tests for drawing, history, local project round-trip, theme/paper separation, and PNG/PDF export. Results are in TEST_REPORT.md.

## Prototype limitations

- No real webcam/user-session test or representative Bengali/English handwriting study has been run on this machine.
- No 60 FPS, 30–60 FPS, under-80 ms, or accuracy target is claimed.
- The setup is unsigned. Qt and all runtime dependency notices still need a full commercial distribution review.
- Image/PDF import, multiple pages, OCR, sharing, accounts, subscriptions, website, and commercial operations are not implemented.
