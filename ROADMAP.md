# Likhio roadmap

Status reflects code checked into the current branch. See [FEATURE_MATRIX.md](FEATURE_MATRIX.md) for the full feature-by-feature audit.

## Product direction — web-first SaaS plus Windows app

The web application is the primary product surface. The existing Windows desktop application remains supported, and both platforms use the versioned `.likhio` document contract. Only the checked items below are implemented; cloud and production services are not implied by the local browser prototype.

1. **Shared design system — partial:** [x] Brand assets, Mist & Lagoon tokens, Manrope/Hind Siliguri, and Lucide are shared in the browser package. [ ] Complete component, accessibility, and responsive-state coverage.
2. **Functional browser whiteboard — partial:** [x] Guest workspace, Canvas 2D ink/shapes/text/stickies, navigation, local save/history, and export. [ ] Multi-select transforms, lasso, alignment, connectors, PDF import, robust crash recovery, and thousands-object profiling.
3. **Browser AI Air Writing — partial:** [x] Local MediaPipe Tasks Vision worker, explicit camera start, filter, and canvas transform integration. [ ] Physical browser/hardware validation, calibration, gesture safeguards, and real handwriting tuning.
4. **Marketing website — partial:** [x] Branded homepage linked to the working product. [ ] Feature pages, template gallery, education, pricing, downloads, tutorials, FAQ, contact, and legal content.
5. **Authentication and dashboard — partial:** [x] Local guest dashboard with recent/starred/search/trash views. [ ] Account, team, permission, and subscription flows.
6. **Cloud board storage — planned:** [ ] PostgreSQL metadata, S3-compatible board assets, Redis where useful, safe sync, and recovery.
7. **Real-time collaboration — planned:** [ ] Choose and validate CRDT semantics, then add WebSockets, presence, sharing, roles, comments, and history.
8. **Windows desktop integration — partial:** [x] Desktop and browser import/export share `.likhio` JSON. [ ] Automatic cloud sync and offline conflict handling.
9. **Subscription and admin — planned:** [ ] Billing, licensing, and operational controls after account and product requirements.
10. **Production testing and deployment — planned:** [ ] Browser/device matrix, accessibility/privacy/security/license review, release pipeline, and monitoring.

The package is a working local-first prototype. It is not yet an account-based SaaS, cloud-connected collaboration product, or production deployment.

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
- [ ] Complete the web-first public website, accounts, licensing, and payment flows after product and legal requirements are specified.

## Validation gates

- [ ] Test canvas performance at 1,000, 5,000, and 10,000 mixed objects on documented representative hardware; current synthetic desktop-host results are in `TEST_REPORT.md`.
- Validate UI scaling, keyboard access, reduced motion, and long camera sessions on Windows hardware.
- Do not claim camera accuracy, live FPS, handwriting recognition quality, collaboration, or production readiness without representative measured results.
