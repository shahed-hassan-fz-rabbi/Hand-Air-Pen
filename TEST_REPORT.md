# Test report

## Responsive web layout pass — 2027-01-01

- Increased the mobile navigation button and menu row hit areas to at least 44px.
- Expanded route smoke coverage to 20 public, auth, workspace, account, invite, offline, and classroom-start routes at 320, 390, 768, 1024, and 1440px. Added core workspace, whiteboard, and classroom-start layout checks at 320×780, 390×844, 768×1024, 844×390 landscape, 1024×768, and 1440×900.
- Captured and reviewed mobile workspace, whiteboard, and classroom-start screenshots. Board header/tools stay inside the viewport; short landscape toolbars remain horizontally scrollable instead of clipping controls.
- `cd web && npm run test:all`: TypeScript and ESLint passed; 42 unit tests passed; production build passed; 5 Playwright tests passed and 1 LiveKit E2E was skipped because Docker/loopback LiveKit was unavailable.
- Physical Android/iOS behavior, authenticated account screens, and real-device classroom behavior remain unverified.

## Session-aware website navigation — 2027-01-01

- Added responsive navbar behavior for guest and signed-in Supabase sessions, including account/workspace links and sign-out. Added a pending-session state to avoid briefly presenting guest actions while an existing session is checked.
- Playwright confirms mobile guest navigation exposes Sign in/Create account and that Create account opens the registration page. The existing route smoke test checks 15 routes at 320, 390, 768, 1024, and 1440 CSS pixels and reports no horizontal overflow or uncaught page errors.
- `cd web && npm run typecheck`: passed. `cd web && npm run lint`: passed after excluding generated Playwright trace/report artifacts. `cd web && npm test`: 42 passed. `cd web && npm run test:e2e`: production build passed; 4 E2E passed, 1 LiveKit test skipped because Docker/loopback LiveKit was unavailable.
- Hosted sign-in, session refresh, and sign-out were not verified because staging Supabase authentication could not be exercised in this environment.

## Website usability pass — 2027-01-01

- Added route/responsive browser coverage for 15 marketing, auth, workspace, and classroom-start routes at 320, 390, 768, 1024, and 1440 CSS pixels. The test checks route response, main heading, horizontal overflow, page errors, and the mobile navigation link to Templates.
- Added a guest workspace flow test covering board creation, starring, moving to Trash, canceling permanent deletion, and confirming permanent deletion.
- `cd web && npm run test:all`: TypeScript and ESLint pass; 42 unit tests pass; optimized production build passes; 4 Playwright tests pass. The LiveKit classroom test is skipped because Docker/loopback LiveKit is unavailable.
- Captured homepage desktop and mobile screenshots in the ignored Playwright output folder. Both layouts were visually inspected after the route checks.

## Presenter viewport follow — 2027-01-01

- Added a device-size-independent classroom camera payload (world center and zoom), cross-viewport conversion, host debounced viewport broadcasts, guest follow/pause/resume, a request-current-view path, and host “Bring everyone to presenter view.” Manually panning or zooming a guest canvas pauses following; forced host view updates resume it.
- Added coordinate tests for transfer from a 1440×900 presenter canvas to a 390×844 student canvas and for zoom bounds. Expanded classroom control tests for valid, malformed, out-of-range, and wrong-type viewport messages.
- `cd web && npm run typecheck`: passed.
- `cd web && npm run lint`: passed without warnings.
- `cd web && npm test`: 42 tests passed across 9 files.
- `cd web && npm run test:e2e`: production build passed; both offline browser tests passed and the LiveKit classroom E2E was skipped because Docker/loopback LiveKit is unavailable. Cross-context presenter follow, hosted behavior, and physical device behavior remain unverified.

## Bounded classroom data protocol — 2026-12-22

- Replaced classroom Yjs chunk handling with an assembler capped at 8 MiB per update, 16 pending assemblies, 16 MiB total buffered data, and a 15-second expiry. It validates chunk indexes and sizes, scopes message IDs to the sender, and handles duplicate/conflicting chunks without byte-count corruption.
- Runtime-validates classroom control messages, drops unauthorized drawing packets without replying with a board snapshot, and limits host sync responses per participant and globally. Invalid Yjs updates are ignored instead of escaping the event handler.
- Added 6 protocol unit tests. Current `npm test` result is 35 passed across 7 files; typecheck and lint pass.
- `cd web && npm run test:e2e`: production build passed; 2 offline browser tests passed and the classroom media test was skipped because Docker/loopback LiveKit is unavailable in this environment. Two-context behavior after this protocol change remains unverified until the local LiveKit service is available.

## Supabase Realtime queue recovery — 2026-12-22

- Realtime updates are split into transport-sized batches without discarding later updates. Failed sends retry with capped exponential backoff while the subscription remains active; reconnect replaces stale pending entries with the current Yjs state. Incoming base64 updates are length-checked before decoding.
- Added unit tests that send two large independent Yjs updates through separate batches and verify both values survive, plus oversize handling and retry delay caps.
- `npm run typecheck`, `npm run lint`, and `npm test` passed; Vitest reports 38 tests across 7 files.
- `npm run test:e2e`: production build passed, both offline browser tests passed, and the LiveKit classroom E2E was skipped because Docker is unavailable. Hosted Realtime and two-account reconnect remain unverified.

## Cloud snapshot retry recovery — 2026-12-22

- Transient snapshot save and conflict-refresh failures retain the latest device board and retry with capped exponential backoff while the board stays online. Read-only roles do not retry indefinitely; unmount cleanup clears pending retry timers.
- Added retry-policy tests. Final `npm run typecheck`, `npm run lint` (zero warnings/errors), and `npm test` pass; Vitest reports 40 tests across 8 files.
- Final `npm run test:e2e` production build passed; both offline browser tests passed and the LiveKit classroom test was skipped because Docker is unavailable. No hosted Supabase retry or conflict test ran.

## Classroom API hardening and current environment recheck — 2026-12-22

- Added server-route tests for classroom creation, guest joining, room management authorization, participant removal, ending a room, validation failures, and service configuration failures. Token responses use `private, no-store`; LiveKit URLs with embedded credentials, query strings, or fragments are rejected so they cannot be returned to browsers.
- `cd web && npm run typecheck`: passed.
- `cd web && npm run lint`: passed with zero warnings or errors.
- `cd web && npm test`: 29 tests passed across 6 files, including 8 classroom route tests and 3 LiveKit configuration tests.
- `cd web && npm run test:e2e`: optimized production build passed; 2 offline Playwright tests passed and 1 LiveKit classroom test was skipped because Docker/loopback LiveKit was unavailable in this environment. A prior run with the local LiveKit service passed all 3 E2E tests; this current run does not repeat that media evidence.
- Hosted authentication, database migration history, cloud board persistence, and cross-user isolation remain blocked/unverified; this check did not touch the remote database or any paid service.

## Real-world testing preparation and local screen sharing — 2026-12-22

- `cd web && npm run typecheck`: passed.
- `cd web && npm run lint`: passed with zero warnings or errors.
- `cd web && npm test`: 18 unit tests passed across 4 files. Classroom policy tests cover Poor/Lost adaptation, the slower standard-quality recovery delay, and the short normal/long low-bandwidth Yjs batching windows.
- `cd web && npm run test:e2e` with the local loopback LiveKit development service: production build passed; all 3 Playwright E2E scenarios passed. The classroom E2E uses two isolated Edge contexts on one laptop, fake microphone/camera devices, and generated canvas display tracks. It verifies share-track playback, two simultaneous presenters, selection of a presenter, recovery after a synthetic `ended` event, in-app stop, board/chat/permission flows, and simulated signaling reconnection/replay. The test does not operate the native browser share picker or its stop button; this is simulated integration evidence only.
- Captured desktop and 390×844 mobile-sized browser screenshots at `docs/screenshots/classroom/`. They show a generated test display stream, not a real screen share or Android device.
- Implemented local LiveKit quality-signal adaptation with 1.2-second poor/lost entry and 5-second good/excellent recovery. No poor network was induced, so the timer-to-camera switch is covered by unit policy assertions but not a real network test.
- Classroom Yjs deltas are coalesced over 32 ms normally and 100 ms in low-bandwidth mode, then sent through LiveKit’s reliable data path. The existing two-context E2E checks that drawing still reaches both boards; no packet-volume benchmark was run.
- Physical laptop/Android, different internet connections, real camera/microphone, actual MediaPipe plus meeting camera, native full/window/tab picker, system audio, and hosted staging remain **not run**. See `REAL_DEVICE_TEST_PLAN.md` and `STAGING_SETUP_CHECKLIST.md`.
- No Windows desktop source, installer, hosted account, payment, or public deployment was touched.

## Offline browser and local LiveKit milestone — 2026-12-22

- `npm run typecheck`: passed.
- `npm run lint`: passed with zero warnings or errors. This resolves the seven prior board/canvas warnings and adds no suppressions.
- `npm test`: 15 unit tests passed across 3 files. Test count history: 13 before the realtime-batching spec, 14 after that test, 15 after the durable Yjs conflict-merge test.
- `npm run build`: passed as part of `npm run test:e2e`.
- `npm run test:e2e`: 3 passed in a production Next.js build. The LiveKit case ran with a local Docker LiveKit development server and two isolated Edge contexts on the same laptop. It covered host room creation, copied invite/QR route, guest display-name join, shared vector edits in both directions, host drawing toggle, fake microphone and camera with remote track attachment, chat, hand raise, host removal, end-for-everyone, and automatic reconnect plus Yjs replay after closing the guest signaling socket.
- Offline E2E verified production service-worker install and v1 cache cleanup, cached guest/app/model/WASM assets, browser-profile restart with network offline, saved guest board reopen/edit/export, and offline Air Writing worker initialization with fake camera input. These are browser-simulated camera and connectivity checks, not a physical webcam or two-device LAN result.
- `npm run db:lint`: no public-schema errors. `npm run db:test`: all 38 local pgTAP assertions passed. `npm audit --audit-level=low`: zero vulnerabilities.
- Not tested: hosted Supabase/auth/OAuth, two-account RLS workflows, screen-share capture/remote playback, physical camera quality, Wi-Fi/hotspot LAN, network-loss reconnection, storage quota eviction, cloud conflict against two hosted accounts, or production credentials/deployment.
- The local LiveKit service is loopback-only and uses development credentials. No hosted service was purchased or deployed. No Windows app or installer files were modified.

## Browser connectivity modes foundation — 2026-12-22

- `cd web && npm run typecheck`: passed.
- `cd web && npm test`: 14 tests passed across 3 files, including a Yjs update-batching test.
- `cd web && npm run lint`: 0 errors; 7 warnings remain in existing board/canvas code.
- `cd web && npm run build`: final optimized production build passed and generated the offline route and web manifest.
- Opened the production workspace and an existing local board in the browser; the connectivity menu showed Offline Whiteboard and Low Bandwidth modes, plus Local Network and Online Live modes marked unavailable with their requirements. The workspace storage panel rendered.
- The browser was online during this smoke check. Service-worker cold offline reload, offline export, storage-quota handling, and reconnect integration were not exercised. No physical LAN with another device, local-host session, media session, or hosted classroom was tested.
- No Windows desktop files or installer were changed in this slice.

## Website UI refinement — 2026-12-22

- `cd web && npm run typecheck`: passed.
- `cd web && npm test`: 13 tests passed across 2 files.
- `cd web && npm run lint`: exited successfully with 7 existing board/canvas warnings and no lint errors.
- `cd web && npm run build`: optimized Next.js production build passed.
- Reviewed the production site in a browser at explicit 320×780, 375×844, 768×1024, and 1440×900 viewports. Home, workspace, and sign-in were checked at all four widths; the board was checked at 375 and 1440px. No document-level horizontal overflow appeared. The tablet homepage uses a compact menu; the board tool rail intentionally scrolls horizontally on phone widths.
- Visual captures were inspected in the live browser. Camera activation, hosted sign-in, and cloud collaboration were not tested in this UI-only pass.

## Responsive follow-up — 2026-12-22

- Rechecked `/`, `/workspace`, `/auth/sign-in`, `/auth/sign-up`, `/auth/forgot-password`, and `/auth/reset-password` at 280×720, 320×780, 375×812, 430×932, 640×360, 768×1024, 900×768, 1023×768, 1024×768, 1280×800, and 1440×900. No document-level horizontal overflow appeared.
- Inspected the board at 280×360, 320×640, 640×360, tablet, and desktop widths. All ten tools are visible on phone widths; the short-height rail supports horizontal swipe. The Air Writing settings and board-paper popovers fit, and the text and context menus are height constrained.
- `cd web && npm run typecheck`: passed; `npm test`: 13 tests passed; `npm run lint`: 0 errors, 7 existing warnings; `npm run build`: passed.
- The real-camera path, hosted authentication, and cloud collaboration were not exercised. Camera access was not requested.

## Marketing route slice — 2026-12-22

- `npm run typecheck`: passed. `npm run lint`: 0 errors and the same 7 existing board/canvas warnings.
- Opened `/features`, `/solutions`, `/education`, `/templates`, `/pricing`, `/download`, `/about`, `/contact`, and `/help` at 375×812. Each rendered its page heading, with no document-level horizontal overflow.
- Checked the homepage mobile navigation at 320×780 and the Features page at 1280×800. The navigation links expose working local routes; browser console returned no warnings or errors during the review.
- Added `/account/workspaces` and RLS-checked RPCs for team workspace creation and manager-only renaming. `npx supabase migration up` applied the additive migration without resetting the local database; `npm run db:lint` found no public-schema errors; `npm run db:test` passed all 15 pgTAP assertions, including isolation and rename permission tests.
- `npm test`: 13 tests passed. `npm run build`: passed and generated `/account/workspaces` plus all new marketing routes. Lint had 0 errors and 7 existing warnings.
- No hosted backend, paid service, public installer, or customer support channel was used. The signed-in workspace-management UI remains unverified in a browser session.

## Workspace invitation links — 2026-12-22

- Applied `20261222020000_workspace_invitations.sql` to the existing local Supabase stack without resetting the database. `npm run db:lint` found no public-schema errors and `npm run db:test` passed all 26 pgTAP assertions.
- SQL assertions cover manager authorization, invalid role/email rejection, random token issuance, hash-only persistence, invitation email matching, selected-role membership, single use, and privacy isolation.
- `npm run typecheck`, `npm test` (13 tests), and `npm run build` passed. `npm run lint` exited with 0 errors and the same 7 board/canvas warnings.
- The manager form and acceptance screen are connected in code, but no authenticated browser session was available to exercise them end to end. Automatic email delivery and hosted Supabase behavior remain unverified.

## Workspace role security — 2026-12-22

- Applied `20261222030000_workspace_role_security.sql` to the local Supabase stack. It removes direct authenticated writes to workspace/member rows and direct invitation insert/update, then adds a checked role-management RPC.
- Owners can manage admin and lower roles; admins can manage only editor/commenter/viewer roles. Owner roles and self-role changes are rejected. `npm run db:test` passed all 38 pgTAP assertions, including direct privilege revocation and role-boundary checks.
- `npm run db:lint` found no public-schema errors; `npm run typecheck`, `npm test` (13 tests), and the optimized production build passed. `npm run lint` exited with 0 errors and the same 7 existing board/canvas warnings.
- The browser UI now lists accepted workspace members and exposes role controls according to the signed-in user's authority. No account-backed browser interaction or hosted authorization test was available.

## SaaS infrastructure foundation — local verification

- `cd web && npm run typecheck`: passed.
- `cd web && npm run lint`: exited successfully with 7 pre-existing editor/canvas hook/style warnings; no lint errors were reported for the auth, SaaS, or Yjs files.
- `cd web && npm test`: 13 tests passed across 2 files, including 2 Yjs adapter tests for stable IDs and merging concurrent independent object additions.
- `cd web && npm run build`: optimized Next.js production build passed and includes `/account` plus auth routes.
- `npx supabase db reset --no-seed`: local migration applied successfully. `npx supabase test db`: 15 pgTAP assertions passed for profile/workspace isolation, team create/rename permissions, private board isolation, revision writes/conflicts, and version history.
- `npx supabase db lint --local --schema public`: no public-schema errors. The full default lint also visits the local `extensions` schema and reports an upstream `extensions.apply_pg_net_grants` reference to a missing `extensions.grant_pg_net_api_access` function; the project migration did not create that function.
- `npm audit --omit=dev`: 0 production dependency vulnerabilities.
- `python -m unittest discover -s tests -v` with the project source on `PYTHONPATH` and Qt offscreen: 29 tests passed. The shared `.likhio` round-trip fixture now includes stable IDs and confirms the Windows load/save path preserves them.
- No hosted Supabase, Google OAuth, Resend email delivery, Vercel deployment, physical camera, or multi-device live session was tested. Yjs Broadcast traffic is local-code tested via Y.Doc updates; hosted Realtime behavior and live cursor rendering remain unverified.

## Likhio Board 0.2.0 prototype refinement

Status: automated suites passed in this checkout. Browser camera and representative-hardware checks remain unverified.

The unit suite uses Python's built in `unittest` and synthetic 21 point landmark examples. It checks gesture recognition/hysteresis, hand selection, stable dwell, filtering, local calibration, interpolation/corner retention, and the invariant that tracking loss ends a stroke.

### Results

- `python -m unittest discover -s tests -v`: 29 tests passed, including Qt checks for vector drawing/history, grouped edit command undo/redo, multi-object move, Bengali project round-trip, shared browser fixture, PNG/PDF export, world/screen round trips, cursor-anchored zoom, Air Pen mapping, wheel/Space panning, and scene expansion.
- `python -m compileall -q src tests benchmarks scripts`: passed.
- `benchmarks/benchmark_canvas.py` ran at 1,000, 5,000, and 10,000 indexed objects (200 viewport queries each). At BSP depth 12, median/p95 query time was 0.081/0.242 ms, 0.153/0.596 ms, and 0.107/0.317 ms; offscreen 1280×720 renders were 3.68, 5.33, and 3.54 ms. At 10,000 objects depth 8 measured 4.938/10.919 ms in an earlier comparison, so depth 12 is used. These are synthetic, host-specific measurements.
- MediaPipe Tasks 1.4.0 loaded the external model and processed a synthetic 640x480 blank frame in VIDEO mode on LiteRT CPU/XNNPACK; `_select_hand` correctly returned no hand.
- `python -m airpen.camera_demo --help` passed with the optional packages in `.venv`.
- A clean Python 3.14 build environment rebuilt the one-folder app from this tree. Inno Setup produced `dist\installer\LikhioBoard-Setup-0.2.0.exe`; exact sizes and install smoke result are recorded in `PERFORMANCE_REPORT.md` after the final run. The package includes embedded Python, Qt Essentials, OpenCV, MediaPipe, NumPy, fonts, notices, and the hand model.
- `scripts/smoke_installer.ps1` was rerun against the new artifact: it silently installs to a unique temporary directory, checks the executable/Python runtime/hand model/Hind Siliguri font, starts the app offscreen, and silently uninstalls. It uses isolated recovery storage and does not open a camera.
- `scripts/capture_milestone1.py` saved the camera-free UI image at `docs/screenshots/likhio-board-milestone-1.png`.
- The installer is unsigned and remains a prototype artifact, not a production release. Qt's commercial-use guidance calls for commercial wheels for commercial users; distribution terms and obligations need a release review.
- An OpenCV drawing smoke check confirmed fractional fixed-point coordinates render into the canvas.

## Browser product slice

- `cd web && npm run lint -- --quiet`: passed.
- `cd web && npm run typecheck`: passed.
- `cd web && npm test`: 11 tests passed for shared `.likhio` parsing/serialization, viewport transforms, selection bounds and handles, lasso, ordering, and adaptive filtering.
- `cd web && npm run build`: optimized Next.js 16.5.3 production build passed for `/`, `/workspace`, and `/board/[id]`.
- `cd web && npm audit`: 0 vulnerabilities.
- Production browser review: homepage, dashboard, and whiteboard were inspected at 1280×720; dashboard was checked at 820×1180; and the live browser viewport was explicitly set to 390×844. The phone-width board header fits its actions in two rows. The canvas tools use a horizontal top rail and ink controls sit at the bottom. Saved zoom is preserved, so a board may initially be cropped on a narrow screen; fit-to-view shows all objects, though dense boards can become small (28% on the planning template in this check). The Air Writing settings popover was reviewed at phone width. Before/after desktop screenshots are in `docs/screenshots/refinement/`. Browser camera was not started; permission handling and live tracking remain unverified.
- Production paint regression check: local objects render after mount/Strict Mode remount; the board uses a single pending animation frame and resets it during cleanup.
- Browser interaction smoke: selection, document editing actions, theme and paper controls, local autosave, undo/redo, and temporary guest boards were inspected. Temporary QA boards were moved to recoverable Trash; the existing guest board remains.
- `benchmarks/compare_ink.py` ran successfully. The reported timings are medians of 20 runs on this development environment; each filter run starts from a fresh filter instance. Results remain synthetic and hardware-specific.

### Motion filter benchmark

300 generated samples at 30 Hz; RMSE is normalized-coordinate error against the analytic path. Jitter is second-difference error ratio to raw input. Lower is better for the first two metrics.

| Trace | Filter | RMSE | Jitter ratio | µs/sample |
| --- | --- | ---: | ---: | ---: |
| Wave | Raw | 0.003649 | 1.000 | <0.1 |
| Wave | EMA | 0.006020 | 0.277 | 2.13 |
| Wave | One Euro default | 0.012866 | 0.144 | 7.58 |
| Wave | One Euro faster | 0.009132 | 0.195 | 7.39 |
| Wave | One Euro responsive | 0.004950 | 0.328 | 7.09 |
| Wave | Kalman | 0.002183 | 0.143 | 140.50 |
| Wave | Kalman + 20 ms prediction | 0.003042 | 0.157 | 118.82 |
| Corner | Raw | 0.003649 | 1.000 | <0.1 |
| Corner | EMA | 0.007259 | 0.279 | 1.90 |
| Corner | One Euro default | 0.015899 | 0.147 | 4.32 |
| Corner | One Euro faster | 0.011194 | 0.197 | 4.04 |
| Corner | One Euro responsive | 0.005863 | 0.330 | 3.98 |
| Corner | Kalman | 0.003268 | 0.146 | 132.38 |
| Corner | Kalman + 20 ms prediction | 0.004390 | 0.159 | 100.31 |

For these generated traces, Kalman had the lowest RMSE with jitter attenuation similar to the default One Euro setup. EMA was faster than either but attenuated less jitter. The tested 20 ms prediction increased RMSE. This does not select a production filter: recorded handwriting and live user trials are still required.

### Curve interpolation benchmark

80 clean samples per analytic path, 8 subdivisions per segment. Error is normalized-coordinate RMSE between interpolated samples and the analytic curve. Time is the median cost per input segment across 20 runs.

| Trace | Method | RMSE | µs/input segment |
| --- | --- | ---: | ---: |
| Wave | Linear | 0.000069 | 6.87 |
| Wave | Cubic Bezier | 0.000519 | 22.15 |
| Wave | Catmull-Rom | 0.000133 | 21.62 |
| Corner | Linear | 0.000417 | 6.88 |
| Corner | Cubic Bezier | 0.000687 | 24.74 |
| Corner | Catmull-Rom | 0.000336 | 21.58 |

Catmull-Rom had the lowest error for the corner trace among cubic methods; the live streaming interpolator falls back to linear samples around turns of 45 degrees or more to preserve corners. Linear interpolation performed best on the sampled smooth wave.

These checks do not measure live FPS, end to end latency, gesture accuracy on people, handwriting quality, lighting robustness, or device compatibility. The OpenCV `shift=8` renderer offers 1/256 pixel coordinate increments, not 1/256 pixel camera accuracy. No physical camera or target hardware test was possible in the current environment. EMA has only synthetic results; resampling remains unbenchmarked.
