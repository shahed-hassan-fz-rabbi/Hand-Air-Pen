# Changelog

# Unreleased — Professional refinement

- Add browser multi-object selection, lasso, resize/rotate handles, object clipboard shortcuts, grouping, locking, layer order, and contextual editing controls.
- Add desktop batch movement history and right-click duplicate, group/ungroup, lock/unlock, layer order, and delete actions.
- Preserve optional rotation, lock, group, and layer metadata in shared `.likhio` documents; test a shared browser fixture through desktop round-trip.
- Add browser Air Writing sensitivity presets and an opt-in local diagnostics panel.
- Refine responsive homepage/workspace/board layouts, mobile tool docks, theme and paper controls, and fix first-paint recovery after React Strict Mode cleanup.
- Allow an explicit `LIKHIO_BUILD_PYTHON` interpreter for reproducible Windows builds when `.venv` uses a different Python ABI.

## 0.2.0 — Likhio Board prototype

- Apply the supplied Likhio wordmark and Mist & Lagoon design system.
- Add a PySide6 canvas-first desktop workspace around the existing OpenCV/MediaPipe and handwriting core.
- Add editable vector tools, local undo/redo, per-board background patterns, local projects/recovery, and PNG/PDF export.
- Add English/Bengali UI, bundled Manrope/Inter/Hind Siliguri fonts, camera preview/status, and guided writing-area calibration.
- Package the UI, Python/CV runtime, fonts, and hand model in the Windows installer.

## 0.1.0 — AirPen core prototype

- Add a camera-independent gesture and digital ink research core.
- Add an optional local OpenCV/MediaPipe camera demo and synthetic filter/spline comparison.
