# Likhio feature matrix

Status is based on the checked-in code, not the product brief. **Implemented** means an end-to-end local path exists; **Partial** means only a limited version exists; **Planned** means assigned to a later milestone; **Missing** means there is no working implementation or committed milestone for it.

## Canvas engine

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Infinite canvas | Implemented | The scene grows ahead of the visible viewport as pan/zoom approaches its current extent; there is no page boundary. |
| Vector rendering | Implemented | Strokes, text, and basic shapes are editable scene items. |
| World/screen transforms | Implemented | Shared floating-point adapter maps world, viewport, and normalized camera coordinates. |
| Zoom centered under cursor | Implemented | Ctrl+wheel/pixel zoom preserves the world point under the pointer. |
| Mouse wheel navigation | Implemented | Wheel notches pan; Ctrl+wheel zooms around the cursor. |
| Touchpad navigation | Implemented | Pixel-delta pan/zoom stays continuous. |
| Spacebar drag-to-pan | Implemented | Space+drag works on focused canvas; losing focus clears the held-space state. |
| Multi-object selection | Partial | Rubber-band selection exists, but move history only records one object. |
| Lasso selection | Planned | No freeform selection path. |
| Resize and rotate | Planned | Scene items have no transform handles. |
| Drag and drop | Planned | No import/drop target. |
| Smart alignment guides | Planned | No guide detection or rendering. |
| Snap to grid | Planned | Paper grids are visual only. |
| Group and ungroup | Planned | No group object or group commands. |
| Object locking | Planned | Items are not lockable. |
| Layer ordering | Partial | Scene z-order exists; users cannot manage layers. |
| Bring forward / send backward | Planned | No ordering commands. |
| Duplicate, copy, paste, delete | Partial | Eraser and undoable deletion work; clipboard operations are absent. |
| Context menus | Missing | No right-click object menu. |
| Command-based undo/redo | Implemented | `QUndoStack` backs drawing, erasing, and single-item moves. |
| Mini map | Planned | No overview navigation panel. |
| Frames and pages | Planned | One open board per document; no frames or page list. |
| Auto-save and crash recovery | Partial | A local recovery file is written; recovery is not versioned or multi-board. |
| Editable project format | Implemented | Versioned `.likhio` JSON stores local vector objects and paper settings. |
| Viewport culling and spatial index | Implemented | Qt view culling and BSP depth 12; 1,000/5,000/10,000-object query/render benchmarks are checked in. |

## Creation tools

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Pen, pencil, highlighter | Implemented | Local vector strokes with adjustable width/opacity/smoothing. |
| Fountain pen | Planned | No pressure/velocity-shaped nib. |
| Laser pointer | Planned | No pointer overlay. |
| Disappearing ink | Planned | No timed fade. |
| Smart eraser | Partial | Whole-stroke eraser only. |
| Text editor | Partial | Click-to-add text; no in-place rich text editing. |
| Geometric shapes | Implemented | Rectangle, ellipse, and line. |
| Smart connectors and arrows | Planned | No connector graph or arrow tool. |
| Tables | Planned | No table object. |
| Mind maps and flowcharts | Planned | No structured diagram objects. |
| Kanban boards | Planned | No board columns/cards. |
| Image uploads | Planned | No image object or import flow. |
| PDF annotation | Planned | PDF export exists; PDF import/annotation does not. |
| Templates library | Planned | No template catalog. |

## Air writing and AI

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Local OpenCV + MediaPipe hand tracking | Implemented | User-started local camera worker; no frame recording or upload. |
| Air ink as editable vector objects | Implemented | Air strokes use the same scene item and undo stack as mouse strokes. |
| Air writing under zoom and pan | Implemented | Camera and mouse inputs use the same floating-point world/viewport mapper. |
| Guided calibration and motion filtering | Implemented | Local four-area calibration and One Euro filtering. |
| Gesture-controlled navigation/actions | Partial | Draw/hover/erase/pause state exists; zoom, selection, and page gestures do not. |
| Gesture safety guards | Partial | Dwell/hysteresis exist; gesture-to-command confirmation is limited. |
| Intelligent shape recognition | Planned | No shape classifier. |
| Bengali/English handwriting recognition | Planned | Freeform ink only; no OCR or handwriting-to-text. |
| Board summaries, clustering, diagram generation, quiz, math, translation, lecture notes | Planned | No board AI services or on-device language models. |

## Collaboration and teaching

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Offline board editing | Implemented | Local files and recovery; no network dependency for the workspace. |
| Real-time multi-user editing / CRDT | Planned | No collaboration server or conflict-resolution layer. |
| Cursors, links, QR joining, guest access, roles | Planned | No account, sharing, or presence system. |
| Comments, presenter following, voting, timer, reactions, history, sync | Planned | No collaboration features. |
| Presentation mode | Implemented | Full-screen canvas presentation view. |
| Teacher/student modes, recording, camera overlay, spotlight, replay, classroom sessions | Planned | No recording/session workflow; the camera preview is only for local hand tracking. |
