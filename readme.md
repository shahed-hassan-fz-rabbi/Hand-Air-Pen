# Likhio Board

**Write freely. Create effortlessly.**

Likhio Board is an offline-first Windows whiteboard prototype with webcam air writing. The current build preserves the camera-independent Python ink core and adds a canvas-first Qt desktop workspace.

## Workspace

- Floating tools for selection, pan, pen, pencil, highlighter, eraser, text, rectangle, ellipse, and line.
- Editable vector strokes and text with undo, redo, local autosave, `.likhio` projects, PNG export, and PDF export.
- Independent app light/dark appearance and board paper color/pattern, including plain, dots, grids, ruled lines, math grid, and isometric.
- English/Bengali interface, bundled Manrope, Inter, and Hind Siliguri fonts, and the official Likhio logo.
- Local OpenCV + MediaPipe hand tracking with draw, hover, erase, pause, and selection gestures; camera frames are not recorded or uploaded.

![Likhio Board Milestone 1 workspace screenshot](docs/screenshots/likhio-board-milestone-1.png)

This is a prototype. Bengali and English are supported as freeform ink, not OCR or script-aware correction. Physical webcam testing, representative handwriting trials, and release reviews remain outstanding.

## Browser product

The web-first product is in [`web/`](web/README.md). From that directory, run `npm install` and `npm run dev`, then open `http://127.0.0.1:3000`. It includes a local-first browser whiteboard and guest workspace that work without desktop software or an account. Browser boards are saved to that browser's IndexedDB; import/export uses the shared `.likhio` file format. Cloud accounts, sync, and collaboration are not implemented yet.

## Run from source

Requires Python 3.11 or newer, a Windows webcam for Air Pen, and the hand model file for camera tracking.

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-camera.txt -r requirements-desktop.txt
powershell -ExecutionPolicy Bypass -File scripts/download_hand_model.ps1
$env:PYTHONPATH = "src"
.venv\Scripts\python scripts/likhio_board.py
```

The desktop workspace opens to a white board. Wheel or touchpad scroll pans; **Ctrl+wheel** zooms around the pointer. Hold **Space** while dragging to pan; middle-button drag also pans. Use **Start Air Pen** to request the camera. Press **P**, **E**, **H**, **V**, **T**, **R**, **O**, **L**, or **A** to change tools or toggle Air Pen. Ctrl+S saves, Ctrl+Z undoes, Ctrl+Y redoes, and F11 toggles presentation mode.

The camera-independent engine has standard-library-only tests:

```powershell
$env:PYTHONPATH = "src"
python -m unittest discover -s tests -v
```

Run the deterministic synthetic filter and spline comparison with:

```powershell
$env:PYTHONPATH = "src"
python benchmarks/compare_ink.py
```

## Windows installer

Download the hand model and review its license, then run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build_windows.ps1
```

PyInstaller bundles the Python runtime, Qt desktop UI, OpenCV, MediaPipe, NumPy, fonts, and model. Inno Setup produces `dist\installer\LikhioBoard-Setup-0.2.0.exe`. End users do not install Python or computer-vision libraries separately. This prototype uses the PySide6 Essentials Community Edition wheel from pip; Qt's current [commercial-use guidance](https://doc.qt.io/qtforpython-6/commercial/index.html) directs commercial users to the commercial wheels. Resolve licensing before any closed-source commercial release. The installer is unsigned and is not a production release.

## Project notes

See [FEATURE_MATRIX.md](FEATURE_MATRIX.md), [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ROADMAP.md](ROADMAP.md), [PROGRESS.md](PROGRESS.md), and [TEST_REPORT.md](TEST_REPORT.md). Canvas transforms and indexing are documented in [docs/CANVAS_ENGINE.md](docs/CANVAS_ENGINE.md); benchmark methods and results are in [docs/PERFORMANCE_DECISION.md](docs/PERFORMANCE_DECISION.md).
