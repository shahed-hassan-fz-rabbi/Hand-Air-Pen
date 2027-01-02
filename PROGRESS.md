# Progress

## 2027-01-01 — Responsive web layout pass

| Status | Work |
| --- | --- |
| Completed | Increased the mobile navigation trigger and menu rows to 44px minimum touch targets. Expanded responsive browser coverage to the homepage, public pages, auth routes, account routes, invitations, offline page, workspace, whiteboard, and classroom start. |
| Tested | 20 routes at 320, 390, 768, 1024, and 1440px. Workspace, whiteboard, and classroom start also passed at 320×780, 390×844, 768×1024, 844×390 landscape, 1024×768, and 1440×900. TypeScript and ESLint pass; 42 unit tests pass; production build passes; 5 Playwright tests pass and 1 LiveKit test is skipped without Docker. |
| Remaining | Physical Android/iOS checks, authenticated account screens, and the live classroom with real devices still need device and hosted-service verification. |
| Production verified | No. |

## 2027-01-01 — Session-aware website navigation

| Status | Work |
| --- | --- |
| Completed | Replaced static marketing auth buttons with a responsive navigation component that follows Supabase session changes. Guests get Sign in/Create account; signed-in users get Workspace, Account settings, and Sign out. Sign-out failures show an actionable message, and mobile navigation has accessible expanded/closed states. |
| Tested | Mobile guest navigation and account-creation routing pass in Playwright; 15 public/auth/workspace routes were checked at five viewport widths. TypeScript and ESLint pass; 42 unit tests pass; production build passes; 4 Playwright tests pass and the local LiveKit test is skipped without Docker. |
| Remaining | Hosted Supabase login/logout and signed-in navbar behavior still need a reachable staging project and real authenticated session. |
| Production verified | No. |

## 2027-01-01 — Website usability and route audit

| Status | Work |
| --- | --- |
| Completed | Added permanent-delete confirmation to the guest workspace Trash flow. Updated homepage preview labeling and clarified public copy about the current team and classroom service limits. |
| Tested | Production browser smoke checks cover 15 website routes at 320, 390, 768, 1024, and 1440px, include mobile navigation, and report no horizontal overflow or uncaught page errors. A board lifecycle test covers create, star, trash, cancel deletion, and confirm deletion. |
| Tested | `npm run test:all`: TypeScript and lint pass; 42 unit tests pass; production build passes; 4 Playwright browser tests pass. The LiveKit classroom E2E remains skipped because Docker is unavailable. |
| Remaining | Physical-device layout checks, hosted auth/cloud and classroom sessions, legal pages, and external service setup still need their required owners/configuration. |
| Production verified | No. |

## 2027-01-01 — Presenter viewport follow

| Status | Work |
| --- | --- |
| Completed | Added a shared canvas camera representation (world center and zoom), plus viewport conversion that preserves camera position across desktop and mobile canvas sizes. Hosts now broadcast debounced camera updates; guests start following, can pause/resume, and can re-request the presenter view. Hosts can force “Bring everyone to presenter view.” |
| Completed | Added bounded runtime validation for presenter viewport/request controls and throttled host responses to requests. Remote camera application does not re-broadcast or disable following. Local pan/zoom stops follow. |
| Tested | TypeScript and ESLint pass. Vitest reports 42 passing tests across 9 files, including viewport conversion, zoom clamping, and malformed control packets. Production build and two offline Playwright tests pass; the LiveKit classroom E2E is skipped because Docker is unavailable. |
| Remaining | Presenter-follow interaction has not been tested between two live classroom participants; current environment does not have Docker/LiveKit. Hosted and physical-device tests remain outstanding. |
| Production verified | No. |

## 2026-12-22 — Classroom API hardening and current environment recheck

| Status | Work |
| --- | --- |
| Completed | Added host/join token response `Cache-Control: private, no-store`; reject LiveKit URLs containing username/password/query/fragment data before returning the endpoint to browsers. |
| Tested | Added 8 classroom API route tests for room creation, guest join, host authorization, removal/end actions, and validation; added 3 LiveKit config tests. Typecheck, lint, all 40 unit tests, and production build passed. |
| Tested | Playwright passed 2 offline browser tests. The classroom media test was skipped because Docker/loopback LiveKit was unavailable in this environment. An earlier 3-test run with the local LiveKit service is recorded below and remains simulated same-device evidence. |
| Remaining | Hosted Supabase access/URL, hosted LiveKit, real devices, native browser share picker, external-network and physical camera/microphone checks. |
| Production verified | None. |

## 2026-12-22 — Bounded classroom data protocol

| Status | Work |
| --- | --- |
| Completed | Replaced the unbounded LiveKit Yjs chunk map with a bounded assembler: 8 MiB per update, 16 in-flight assemblies, 16 MiB aggregate buffered bytes, and 15-second expiry. Assemblies are isolated by sender; duplicate and inconsistent chunks cannot inflate or corrupt byte accounting. |
| Completed | Added runtime validation for classroom control packets, ignore unauthorized drawing data without sending an amplified state snapshot, and throttle host sync responses. Invalid Yjs updates are dropped without crashing the classroom handler. |
| Tested | Added six protocol tests for chunk round trip, malformed/oversized packets, duplicates, sender isolation, expiry, concurrent assembly limits, and control-message validation. |
| Remaining | Full two-context LiveKit E2E requires the local loopback server; hosted and physical network tests remain blocked by infrastructure/devices. |

## 2026-12-22 — Supabase Realtime queue recovery

| Status | Work |
| --- | --- |
| Completed | Keep queued updates when a batch reaches the Realtime transport limit, retry transient send failures with capped exponential backoff, resume from current Yjs state after reconnect, and bound inbound decoding before allocating binary data. |
| Tested | Added unit coverage for multi-batch delivery preserving final Yjs state, oversized update handling, and retry delay caps. Full unit suite now has 38 passing tests. |
| Remaining | Hosted broadcast behavior, offline recovery with two authenticated accounts, and real network interruption tests need reachable staging and independent sessions. |

## 2026-12-22 — Cloud snapshot retry recovery

| Status | Work |
| --- | --- |
| Completed | Transient snapshot-save failures now keep the latest IndexedDB-persisted board queued and retry with capped exponential backoff. A failed conflict refresh retries without dropping the local copy; read-only board access stops futile cloud retries. Retry timers are cleared when the board editor unmounts. |
| Tested | Added two unit checks for snapshot retry timing. Typecheck, lint, and all 40 unit tests pass; production build passes. Playwright passes both offline tests; the LiveKit test remains skipped without Docker. |
| Remaining | Hosted Supabase retry/conflict behavior and two-account offline/reconnect tests require the staging URL and database permission. |

## 2026-12-22 — Real-world testing preparation and hosted staging readiness

| Status | Work |
| --- | --- |
| Completed | Added large screen-share stage, native browser capture options, presenter selection, track-ended recovery, and independent microphone behavior. Automated stop recovery uses a synthetic `ended` event; native picker-stop remains unverified. |
| Completed | Added automatic local LiveKit quality handling: lower active camera on sustained poor/lost quality; restore after stable good/excellent quality; audio and reliable vector updates remain independent. Coalesce Yjs updates over 32 ms normally and 100 ms in low-bandwidth mode. |
| Tested | TypeScript, ESLint, 18 unit tests, production build, and all 3 Playwright E2E tests passed against loopback LiveKit and isolated Edge contexts. Screen/video streams and camera/mic were simulated. |
| In progress | Hosted staging is prepared but not configured. Exact service setup and variable checklist is in `STAGING_SETUP_CHECKLIST.md`. |
| Remaining | Native full-screen/window/tab picker, system audio, real microphone/webcam, MediaPipe plus meeting camera, laptop-to-Android, separate networks, and physical reconnect checks. |
| Blocked | Physical and hosted tests require the user’s staging projects, HTTPS deployment URL, and real laptop/Android access. No secrets were requested in chat. |
| Production verified | None. There is no hosted URL, hosted auth/RLS check, or real-device result. |

The local media test service is loopback-only; the generated browser display stream is not a physical screen share. See `REAL_DEVICE_TEST_PLAN.md` for the evidence matrix and `DEPLOYMENT_READINESS_REPORT.md` for the Vercel/LiveKit/Supabase boundary.

## 2026-12-22 — Offline verification, durable sync recovery, and local LiveKit classroom

- Production Edge/Playwright cold-started the browser with the network offline after an app-shell install, deleted a synthetic v1 worker cache during upgrade, reopened a saved guest board, edited and exported it, and started local MediaPipe using cached model/WASM files plus a fake camera.
- Added IndexedDB-persisted cloud sync intent, common-base snapshot and local/remote conflict snapshots. A revision conflict pauses retries and gives explicit merge, keep-device, and use-cloud actions; Yjs merge tests preserve independent concurrent object additions.
- Added LiveKit room create/join/manage server routes with short-lived role tokens, host verification, a per-process abuse guard, local Docker development service, browser QR/invite, shared Yjs vector canvas, host-controlled drawing relay, chat, hand raise, mic/camera/screen controls, participant removal, meeting end, and reconnection state replay.
- Production E2E with two isolated Edge contexts on one laptop passed: room creation/join, copied link/QR, board sync in both directions, drawing permission UI, fake mic/camera and remote track attachment, chat, hand raise, participant removal, meeting teardown, and automatic reconnect/Yjs replay after closing the guest signaling socket. This is not a physical-device, LAN, hosted-service, screen-share, or external network-loss result.
- `npm run typecheck`, `npm run lint` (zero warnings/errors), `npm test` (15 unit tests), production build and Playwright (3 E2E tests) pass. Local Supabase schema lint passes; all 38 pgTAP checks pass. `npm audit --audit-level=low` reports zero vulnerabilities.
- The historical browser count changed from 13 to 14 when the Yjs batching test was added; the current 15th unit test covers cloud-conflict snapshot merge. E2E tests are counted separately.
- Hosted Supabase, Google OAuth, mail delivery, Vercel, public LiveKit, persistent collaboration storage, actual two-device LAN, secure LAN media, physical camera, quota exhaustion, and screen-share/network-loss verification remain outstanding. No public deployment or Windows app change was made.

## 2026-12-22 — Browser connectivity modes foundation

- Added a production service worker that caches the guest workspace/board routes, offline fallback, and same-origin application assets; added an offline fallback page and web app manifest.
- Added browser storage usage reporting and an explicit request for persistent storage. Local board write errors now point users to export/recovery steps.
- Added Offline Whiteboard and Low Bandwidth mode controls. Offline mode pauses cloud sync while keeping the local IndexedDB board; low-bandwidth mode batches Yjs vector updates and queues the latest local snapshot for revision-checked reconnect sync.
- Lint, TypeScript, and unit tests pass; the unit suite has 14 tests. The final optimized production build passed. A local production-browser smoke check confirmed the connectivity menu and storage panel render; browser offline/cold-reopen and reconnect integration behavior remain unverified.
- Local Network Classroom and Online Live Classroom are explicitly unavailable. No local host, guest room, media path, or actual two-device LAN test exists; no claim of LAN/offline-classroom support is made.

## 2026-12-22 — Website UI refinement

- Unified the browser design tokens, button states, focus treatment, typography, and panel styles across the landing page, workspace, account/auth screens, and whiteboard shell while retaining the official Likhio identity and Mist & Lagoon palette.
- Refined the homepage preview and copy to describe local browser behavior accurately, tightened workspace board actions and account navigation, and improved auth form sizing and labels.
- Collapsed the homepage navigation into a compact menu below desktop width after checking the production build at 320×780, 375×844, 768×1024, and 1440×900. Home, workspace, and sign-in were checked at 320, 375, 768, and 1440px; the board was checked at 375 and 1440px. No document-level horizontal overflow appeared in those checks.
- Verified `npm run typecheck`, `npm test` (13 tests), `npm run lint` (0 errors; 7 existing board/canvas warnings), and `npm run build`.
- Live browser screenshots were reviewed at phone, tablet, and desktop widths. Physical webcam behavior, hosted auth, and real-time cloud collaboration were not part of this visual pass.

## 2026-12-22 — Responsive follow-up

- Rechecked the homepage, workspace, and all sign-in/recovery routes at 280×720, 320×780, 375×812, 430×932, 640×360, 768×1024, 900×768, 1023×768, 1024×768, 1280×800, and 1440×900; no document-level horizontal overflow appeared. The whiteboard was also inspected at 280×360.
- Kept all phone-width canvas tools visible in two rows, switched the rail to a swipeable row on short screens, and compacted the board header through tablet widths. Made export, paper, Air Writing, selection, context-menu, and text-edit surfaces fit or scroll within short viewports.
- Visually verified the Air Writing and paper settings at 320×640 and 280×360. Browser camera access was not requested.
- `npm run typecheck`, `npm test` (13 tests), and `npm run build` passed. `npm run lint` exited with 0 errors and 7 existing board/canvas warnings.

## 2026-12-22 — Frontend Phase 1, marketing route slice

- Added a shared Likhio marketing header/footer and dedicated Features, Solutions, Education, Templates, Pricing, Download, About, Contact, and Help Center routes. Existing homepage, auth, account, workspace, and board routes remain in place.
- Connected navigation and CTAs to actual board, template, workspace, auth, or help routes. Pricing, public installer download, and customer support are shown as unavailable until the required services and release checks exist.
- Reviewed all nine new routes at 375×812, checked the mobile menu at 320×780, and inspected Features at 1280×800. No document-level horizontal overflow or browser console warnings/errors appeared in those checks.
- `npm run typecheck` and `npm run lint` passed; lint retains 7 existing warnings.
- Added an authenticated workspace-management route to create and rename team workspaces. The additive local migration uses atomic creation and a manager-only rename RPC; schema lint, 15 pgTAP assertions, 13 browser unit tests, and the production build pass. No account-backed browser session was available to exercise the signed-in UI.

## 2026-12-22 — Workspace invitation links

- Added a manager-only RPC that issues a cryptographically random, seven-day invitation token and stores only its SHA-256 hash. New invitations replace an older unused invitation for the same email and workspace; admin role grants are excluded.
- Added workspace invitation controls to create and revoke pending links, plus an acceptance route that requires a signed-in account with the invited email. The link is shown once to the manager for private manual sharing because hosted email delivery is not configured.
- Added SQL checks for token hashing, role/email validation, account isolation, acceptance, and replay rejection. The local schema lint and 26 pgTAP assertions pass; the browser build includes `/invite/accept`. No account-backed UI session or live email delivery was tested.

## 2026-12-22 — Workspace role controls and write hardening

- Removed direct authenticated insert/update/delete privileges on workspace and membership rows and direct insert/update on invitations. Workspace creation, rename, invitation, acceptance, and role changes now use checked RPC paths; manager invite revocation still uses its RLS-checked delete policy.
- Added role controls for accepted members. Owners can promote/demote admins and set member roles; admins can manage editor/commenter/viewer roles but cannot alter an owner, promote an admin, or change their own membership role.
- Added local SQL assertions for direct privilege revocation and role boundaries. `npm run db:test` passes all 38 pgTAP assertions. Authenticated browser interaction still needs a configured account-backed session.

## 2026-12-18 — SaaS infrastructure foundation

- Added the first Supabase migration for profiles, personal/team workspaces, memberships, boards, version rows, board permissions, comments, invitations, private assets, account settings, and reserved billing records.
- Added row-level policies for board/workspace data, private Storage buckets, and private board Broadcast/Presence topics. Board writes go through authorization-checked RPCs; snapshots use expected revisions and append version records.
- Added SSR email/password auth, recovery/callback routes, Google OAuth initiation, account profile editing, local-board import, cloud board listing, and signed-in snapshot sync. Device copies remain available offline.
- Added a tested Yjs document adapter and private Realtime Broadcast transport with online participant presence. Presence count is shown; collaborator cursors and full offline CRDT replay remain future work.
- Extended the shared `.likhio` contract additively with stable object IDs and preserved them through Windows load/save; the shared browser fixture now verifies the cross-platform round trip.
- Added local pgTAP tests and Auth/deployment/security/schema setup docs. No remote Supabase, Google, Resend, or Vercel credentials were configured, and nothing was deployed.
- Remaining: add live cursor rendering, finish invitation and cloud board management UI, complete remote security review, and run hosted email/OAuth/deployment tests only after credentials and approval.

## 2026-12-18 — Professional product refinement

- Reviewed the desktop and browser implementations against `FEATURE_MATRIX.md`, `ROADMAP.md`, existing test records, and current screens. The web application remains local-first; account and cloud foundations exist, but hosted services and complete collaboration are not configured.
- Improved browser object editing: multi-selection, lasso, resize and rotate handles, duplicate/copy/paste, grouping, locking, layer order, keyboard delete, and contextual object controls. Added desktop batch movement history and right-click duplicate, group/ungroup, lock/unlock, layer ordering, and delete actions.
- Extended `.likhio` objects with optional rotation, lock, group, and layer fields. Added a shared fixture that round-trips through browser and desktop codecs.
- Added Air Writing Natural/Smooth/Precision presets and local diagnostics for camera, tracking, rendering, confidence, processing time, gesture, and raw/filtered fingertip position. Camera permission remains explicit and frames stay local.
- Refined mobile whiteboard docks, contextual controls, theme and paper settings, fullscreen affordance, and dashboard empty/search states. Fixed the canvas animation cleanup path that prevented the first saved objects from painting after React Strict Mode remounted the board.
- Responsive review was performed on the production web build at 1280×720, 820×1180, and a true 390×844 browser viewport. The phone-width board header now uses two rows so the actions fit. Before/after desktop captures are saved in `docs/screenshots/refinement/`; the live mobile/tablet checks were not exported as files.
- Verification: 29 Python tests, 11 browser tests, Python compileall, browser lint/typecheck/build, and `npm audit --audit-level=low` passed. No webcam was activated; camera FPS/latency and handwriting quality are not claimed as physically tested.
- Remaining: evaluate the small fit-to-view scale on dense boards at phone width; measure target-hardware resource use; add desktop resize/rotate handles, smart guides, and snapping; continue cloud/SaaS work in roadmap order. The installer was rebuilt and smoke-installed from this tree.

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
