# Likhio roadmap

Status reflects code checked into the current branch. See [FEATURE_MATRIX.md](FEATURE_MATRIX.md) for the full feature-by-feature audit.

## Brand and offline desktop foundation — prototype

- [x] Preserve the supplied Likhio logo and Mist & Lagoon palette.
- [x] Build a Windows whiteboard shell with local vector ink, shapes, text, project save/recovery, export, presentation, and bilingual UI.
- [x] Keep camera frames local and start tracking only after a user action.

## Milestone 1 — Infinite canvas and vector engine

- [x] Expand the scene area as the viewport approaches its edge.
- [x] Centralize floating-point world/screen mapping for mouse and air input.
- [x] Pan with Space+drag, middle drag, wheel, and high-resolution touchpad deltas.
- [x] Zoom smoothly around the cursor with wheel/pixel deltas; clamp only the zoom scale.
- [x] Keep vector items in the shared scene and undo history.
- [x] Enable Qt viewport culling and BSP spatial indexing; benchmark 5,000 objects.
- [x] Test coordinate round trips, cursor-anchored zoom, camera mapping, panning, and edge expansion.
- [x] Run synthetic viewport-query/render benchmarks at 1,000, 5,000, and 10,000 objects; representative Windows-device testing remains open.

## Milestone 2 — Selection and object editing

- [ ] Add one undoable transform command for multi-object move, resize, rotate, duplicate, group, lock, and z-order changes.
- [ ] Add lasso selection, transform handles, snap-to-grid, alignment guides, copy/paste, and context menus.
- [ ] Expand the tool model for sticky notes, connectors/arrows, tables, mind maps, flowcharts, Kanban, and frames.
- [ ] Keep tools discoverable through progressive disclosure and contextual controls.

## Milestone 3 — Air writing quality

- [x] Keep Air Pen strokes in the shared coordinate and object-history systems at all zoom levels (delivered with Milestone 1).
- [ ] Improve gesture guards, shape recognition, calibration, and jitter/stroke-end behavior using consented writing traces.
- [ ] Evaluate Bengali and English handwriting recognition with held-out data before selecting offline models.
- [ ] Profile camera-to-ink latency and frame drops on representative low-end laptops.

## Milestone 4 — Frames, templates, documents, and teaching

- [ ] Add frames/pages, templates, image import, PDF annotation, and document export workflows.
- [ ] Add local teacher/student presentation controls, spotlight, camera overlay, and board replay.
- [ ] Add screen/microphone recording only with clear consent and local storage controls.

## Milestone 5 — Collaboration

- [ ] Specify board object operations and conflict semantics, then evaluate a CRDT for the object model.
- [ ] Add a WebSocket collaboration service, live cursors, roles, comments, presenter follow, voting, timer, reactions, and version history.
- [ ] Design sharing, guest access, QR joining, and cloud sync with authentication and security review.
- [ ] Preserve useful offline editing and define reconnect/conflict behavior.

## Milestone 6 — Advanced AI and classroom features

- [ ] Evaluate offline board summarization, note clustering, diagram/mind-map generation, quiz and math assistance, translation, and lecture notes.
- [ ] Add local handwriting-to-editable-text only after Bengali/English recognition quality and licensing are reviewed.
- [ ] Validate teacher/student modes and classroom sessions with representative users.

## Milestone 7 — Commercial release preparation

- [ ] Select project source and model licenses; complete third-party notices and Qt distribution review.
- [ ] Complete privacy, security, accessibility, installer, device-coverage, and performance reviews.
- [ ] Sign and verify release artifacts; prepare support and update processes.
- [ ] Build website, account, licensing, and payment flows only after product/legal decisions and explicit owner approval.

## Validation gates

- [ ] Test canvas performance at 1,000, 5,000, and 10,000 mixed objects on documented representative hardware; current synthetic desktop-host results are in `TEST_REPORT.md`.
- Validate UI scaling, keyboard access, reduced motion, and long camera sessions on Windows hardware.
- Do not claim camera accuracy, live FPS, handwriting recognition quality, collaboration, or production readiness without representative measured results.
