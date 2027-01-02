# Likhio roadmap

Status reflects code checked into the current branch. See [FEATURE_MATRIX.md](FEATURE_MATRIX.md) for the full feature-by-feature audit.

## Product direction — web-first SaaS plus Windows app

The web application is the primary product surface. The existing Windows desktop application remains supported, and both platforms use the versioned `.likhio` document contract. Local Supabase schema/auth scaffolding now exists, but hosted services and complete collaboration are not implied.

1. **Shared design system — partial:** [x] Brand assets, Mist & Lagoon tokens, Manrope/Hind Siliguri, and Lucide are shared in the browser package. [x] Core landing, workspace, auth/account, and board shells use consistent focus/hover states and responsive layouts checked through 1440px desktop, including short landscape. [x] Production browser checks cover 20 routes at 320, 390, 768, 1024, and 1440px; workspace, whiteboard, and classroom start also cover 844×390 landscape and 768×1024 tablet. [x] Mobile navigation has 44px minimum touch targets. [ ] Validate on physical touch devices and complete remaining component/accessibility-state coverage.
2. **Functional browser whiteboard — partial:** [x] Guest workspace, Canvas 2D ink/shapes/text/stickies, navigation, local save/history, export, multi-select/lasso, resize/rotate handles, copy/paste/duplicate, grouping, locking, layer order, and contextual actions. [ ] Smart guides, grid snapping, connectors, PDF import, robust crash recovery, and thousands-object profiling.
3. **Browser AI Air Writing — partial:** [x] Local MediaPipe Tasks Vision worker, explicit camera start, adaptive filter, view-transform mapping, sensitivity presets, and local diagnostics panel. [ ] Physical browser/hardware validation, personal calibration, stronger gesture safeguards, and real handwriting tuning.
4. **Marketing website — partial:** [x] Branded responsive homepage and Features, Solutions, Education, Templates, Pricing, Download, About, Contact, and Help Center routes linked to existing browser flows. [x] Session-aware guest/account actions in the responsive navbar. [ ] Hosted auth session verification, tutorials, legal content, approved pricing, public signed downloads, and a configured support channel.
5. **Authentication and dashboard — partial:** [x] SSR sign in/up, email recovery, callback, profile editing, personal workspace schema, local-board import, cloud board listing, team workspace create/rename, email-locked manual invitations, and checked member-role UI/RPCs. [ ] Automatic invite email, member removal/owner transfer, and complete cloud board controls.
6. **Cloud board storage — partial:** [x] Private board/storage schema, RLS, optimistic snapshot RPC, and local-first sync. [x] Durable local pending marker, capped retry for transient snapshots, preserved common/local/remote snapshots, explicit Yjs merge/local/cloud conflict choices, bounded Realtime batching, transient send retry, and inbound message-size checks. [ ] Hosted two-account validation, cloud trash/star controls, and backup/recovery review.
7. **Real-time collaboration — partial:** [x] Private Realtime authorization, Yjs transport, participant presence count, and a local LiveKit guest classroom with host-created short-lived tokens, guest joins, vector board, chat, hand raise, host-identity checked drawing relay, removal, end-room, and signal reconnect/state replay. [x] Generated-screen-track playback, presenter selection, share-stop recovery, automatic low-quality camera adaptation, and cross-viewport presenter follow with manual pause/resume and host “bring everyone” control. Coordinate and control-message tests pass; a two-context classroom run of presenter follow is still pending because local LiveKit is unavailable in this environment. [ ] Hosted LiveKit, durable post-session Yjs history, physical media tests, live cursors, board sharing, comments, and version restore.
8. **Windows desktop integration — partial:** [x] Desktop and browser import/export share `.likhio` JSON. [ ] Automatic cloud sync and offline conflict handling.
9. **Subscription and admin — planned:** [ ] Billing, licensing, and operational controls after account and product requirements.
10. **Production testing and deployment — planned:** [ ] Browser/device matrix, accessibility/privacy/security/license review, release pipeline, and monitoring.

The package remains a local-first prototype with an in-progress local SaaS foundation. It is not yet a complete account-based SaaS, real-time collaboration product, or production deployment.

## Connectivity modes — web priority

- [x] Add production-only PWA service-worker registration, an offline fallback route, guest route/app asset caching, and browser storage usage/persistence controls.
- [x] Add an Offline Whiteboard / Low Bandwidth mode selector; batch Yjs vector updates and queue revision-checked cloud snapshots for reconnect.
- [x] Verify the production service worker, app/model/WASM cache, old-cache deletion, cold offline browser restart, local board edit/export, and fake-camera offline MediaPipe initialization in Playwright. [ ] Test quota/storage eviction and cloud reconnection/conflict in authenticated browser sessions.
- [ ] Build a teacher-side LAN host and test two physical devices over Wi-Fi/hotspot without internet. The current LiveKit compose service is loopback-only and does not satisfy this requirement.
- [x] Add local LiveKit guest-room/token APIs, browser host/join, Yjs vector data, mic/camera controls, chat, hand raise, host-identity checked drawing relay, removal, end-room, and local signaling interruption/replay E2E.
- [x] Add screen-share picker options, a large shared-screen stage, multi-presenter selection, independent microphone, screen-audio capture where browser-supported, and recovery from browser-ended tracks. [ ] Physical full-screen/window/tab picker and audio checks remain.
- [ ] Validate secure-context certificate onboarding for local camera/microphone use; never claim HTTP private-LAN media is supported without target-browser tests.
- [x] Add audio-first camera-off default, a 180p/10 fps classroom preset, reliable vector board sync, LiveKit SDK reconnect state handling, and automatic camera quality changes from the SDK’s local quality signal with hysteresis. [x] Coalesce classroom Yjs updates into 32 ms normal and 100 ms low-bandwidth batches. [ ] Measure from poor real networks and test interrupted-room/offline queue reconciliation on devices.

Boundary: offline editing/export and locally loaded Air Writing can execute in-browser. A LAN classroom needs a teacher-side local host. Cross-network online classes need hosted signaling/media services and server-side short-lived credentials. The existing classroom uses LiveKit data for in-room Yjs sync and local IndexedDB copies; durable post-session collaboration needs a separate persistent Yjs provider or a documented Supabase snapshot recovery path. No paid/hosted service is configured. See `STAGING_SETUP_CHECKLIST.md` and `REAL_DEVICE_TEST_PLAN.md`.

## Brand and offline desktop foundation — prototype

- [x] Preserve the supplied Likhio logo and Mist & Lagoon palette.
- [x] Build a Windows whiteboard shell with local vector ink, shapes, text, project save/recovery, export, presentation, and bilingual UI.
- [x] Keep camera frames local and start tracking only after a user action.

## SaaS foundation — local prototype

- [x] Add local Supabase Auth, profile/workspace/board schema, RLS, private Storage buckets, and Realtime permission policies.
- [x] Add auth routes, personal account settings, idempotent guest-board import, and revision-checked cloud snapshot writes.
- [x] Add Yjs Broadcast/presence transport for cloud boards.
- [ ] Add live cursor rendering, board sharing and comment flows, automatic invite delivery, and version restore.
- [ ] Validate hosted Google, Resend, Vercel, security, backups, and production operations after credentials and approval are available.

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

- [x] Add browser multi-object move, resize, rotate, duplicate, group, lock, layer ordering, contextual actions, and keyboard copy/paste.
- [x] Add browser lasso selection and transform handles; add desktop undoable multi-object move and right-click duplicate/group/lock/layer/delete actions.
- [ ] Add desktop resize/rotate handles, snap-to-grid, smart alignment guides, and keyboard clipboard actions.
- [ ] Validate grouped-object behavior and editing metadata in repeated desktop/browser round trips.
- [ ] Expand the tool model for sticky notes, connectors/arrows, tables, mind maps, flowcharts, Kanban, and frames.
- [ ] Keep tools discoverable through progressive disclosure and contextual controls.

## Milestone 3 — Air writing quality

- [x] Keep Air Pen strokes in the shared coordinate and object-history systems at all zoom levels (delivered with Milestone 1).
- [x] Add browser Natural/Smooth/Precision filter presets and opt-in live diagnostics for camera, tracking, rendering, confidence, latency, gesture, and fingertip coordinates.
- [ ] Improve gesture guards, shape recognition, calibration, and jitter/stroke-end behavior using consented writing traces.
- [ ] Evaluate Bengali and English handwriting recognition with held-out data before selecting offline models.
- [ ] Profile camera-to-ink latency and frame drops on representative low-end laptops.
- [ ] Run a real-camera walkthrough on the target laptop with explicit camera permission; do not treat synthetic landmark tests as camera validation.

## Milestone 4 — Frames, templates, documents, and teaching

- [ ] Add frames/pages, templates, image import, PDF annotation, and document export workflows.
- [ ] Add local teacher/student presentation controls, spotlight, camera overlay, and board replay.
- [ ] Add screen/microphone recording only with clear consent and local storage controls.

## Milestone 5 — Collaboration

- [ ] Specify board object operations and conflict semantics, then evaluate a CRDT for the object model.
- [ ] Add a persistent collaboration service, live cursors, roles, comments, voting, timer, reactions, and version history; validate presenter follow in a two-context and hosted classroom.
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
