# Canvas engine — Milestone 1

Likhio's canvas is an editable Qt Graphics Scene. `BoardScene` owns world-space vector items and paper rendering; `CanvasView` owns viewport navigation and user input. Pen, shape, text, eraser, and Air Pen edits enter the same scene and `QUndoStack`.

## Coordinate contract

Board geometry and saved `.likhio` points are world coordinates in floating-point scene units. `CanvasCoordinateMapper` snapshots Qt's current viewport transform and provides world-to-screen, screen-to-world, and normalized-camera-to-world conversions. Callers obtain a fresh mapper through `CanvasView.coordinates` so mapping follows the current zoom and pan. Mouse events use floating-point `QPointF` positions, avoiding integer `mapToScene(QPoint)` rounding before a stroke enters the scene.

Air Pen uses its calibrated normalized point and the same viewport mapper as mouse input. This preserves alignment after navigation and keeps camera ink editable and undoable like ordinary vector ink. Camera framing still uses the existing inset rectangle; this milestone does not change tracking or gesture semantics.

## Viewport navigation

`CanvasView.zoom_at()` preserves the world point under its viewport anchor when the scale changes. The scale is clamped from 0.25× through 4×. High-resolution pixel deltas remain continuous; wheel notches are converted to a smaller pan delta. Ctrl+wheel zooms at the pointer. Unmodified wheel deltas pan, Shift routes vertical wheel movement horizontally, Space+drag pans, and middle-button drag pans.

The scene starts with a large indexable rectangle, then grows around the anticipated visible world bounds with at least two viewport widths of margin whenever the view pans, zooms, or resizes. This avoids a user-visible paper edge while keeping Qt's scene rect finite and its spatial index usable. It is an expanding scene implementation of an infinite workspace rather than an unbounded coordinate container.

## Rendering and indexing

Qt paints the vector scene and performs view culling. `BoardScene` uses `QGraphicsScene.BspTreeIndex` with depth 12. The checked-in `benchmarks/benchmark_canvas.py` compares indexed viewport queries and offscreen rendering at 1k, 5k, and 10k synthetic items. Current results and their host-specific scope are recorded in `TEST_REPORT.md` and `docs/PERFORMANCE_DECISION.md`.

This is a first milestone, not a large-board performance guarantee. The current benchmark uses simple rectangles and one viewport query shape; mixed complex strokes, sustained editing, Windows hardware, memory use, and physical display frame pacing still need measurement. Scene mutation and board serialization remain local to the existing Qt scene/project layer.

## Milestone 1 boundaries

The board still has one document surface. Lasso, multi-object transform history, resize/rotate handles, smart guides, grid snapping, groups, lock state, object layers, minimap, pages/frames, and collaboration are not part of this milestone. See `FEATURE_MATRIX.md` and `ROADMAP.md` for current status and next work.
