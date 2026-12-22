# Likhio Web Completion Checklist

Audit baseline: starting commit `06b2ead` on `main`, continued in this milestone. This checklist includes the current web changes. It is an implementation audit, not a launch claim. A feature is “Production verified” only after testing in the deployed environment with representative browsers/devices.

## Connectivity modes

| Mode | Current status | Runs where | What is missing |
| --- | --- | --- | --- |
| Offline Whiteboard | **Locally verified** | Browser | Production Playwright test reopens the guest app and a saved board after restarting Edge offline, edits and exports it, and initializes MediaPipe from locally cached model/WASM assets using a fake camera. Quota eviction and physical-camera recovery remain untested. |
| Local Network Classroom | **Not verified** | Needs a teacher-side host reachable by student browsers | A local LiveKit container is loopback-only. There is no teacher LAN asset/signaling service, no real Wi-Fi/hotspot multi-device test, and no trusted LAN certificate flow. |
| Online Live Classroom | **Locally verified** | Browser plus local LiveKit server | E2E covers two-context host/guest, vector sync, fake mic/camera, chat, hand raise, host removal/end, reconnect/replay, generated screen tracks, remote playback, presenter selection, synthetic track-ended recovery, and in-app stop. Native picker options, hosted LiveKit, physical devices, waiting room, and durable room history remain. |
| Low Bandwidth | **Partial** | Browser plus local/cloud transports | Durable snapshot queue/conflict metadata is in IndexedDB. Classroom vector updates are reliable Yjs packets; mic remains independent; LiveKit quality changes can switch active camera between 180p/10 fps and 180p/20 fps with enter/restore delays. No real packet-loss or physical-network benchmark has been run. |

### Hosting boundary

- **Can run entirely in-browser:** local whiteboard editing, IndexedDB documents, `.likhio`/PNG export, presentation playback after the app assets are available, and local MediaPipe Air Writing after explicit camera permission on a secure context.
- **Needs a local host service:** serving app assets with no internet, a join endpoint and QR target, room admission/permissions, WebSocket signaling, peer discovery, and classroom state routing for local Wi-Fi/hotspot sessions. Students do not need to install that host service.
- **Needs an online service:** internet-reachable signaling, secure short-lived room tokens, TURN/SFU media relay for dependable cross-network audio/video/screen sharing, and hosted account/cloud persistence. Service credentials must remain server-side.
- **Certificate constraint:** camera, microphone, and screen-capture APIs require a secure browser context. An HTTP private-LAN address is not a dependable secure context. The host certificate/trust onboarding must be solved and checked on target browsers before promising media sharing on LAN.

## Phase 1 — Guest workspace and persistence

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Start a board without an account | **Locally verified** | `/board/new` creates a browser-local board. |
| IndexedDB autosave and reopen | **Locally verified** | `web/src/lib/board-store.ts`; production Edge E2E restarts the browser offline and reopens, edits, and exports a saved guest board. |
| Recent/all boards, thumbnails, starred, search, trash, restore | **Implemented** | Workspace UI and IndexedDB record state exist. |
| Import/export `.likhio`, export PNG | **Implemented** | Existing browser workspace/editor controls. |
| Rename and duplicate local boards | **Not started** | No board metadata CRUD controls. |
| Storage usage/quota reporting and write-failure recovery | **In progress** | Browser reports approximate origin storage and can request persistent storage; quota errors advise export/removing boards. No forced-quota test or durable recovery queue exists. |
| Preserve guest boards during sign-in/logout | **In progress** | Local copies remain on device and import is additive; login/register/logout migration acceptance tests are still required. |
| Offline app-shell/cache | **Locally verified** | Production E2E checks route/app/model/WASM caches, removes a simulated v1 cache, and cold reopens offline. Quota and storage eviction remain. |

## Phase 2 — Browser whiteboard

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Vector pen/highlighter/eraser, text, sticky notes, basic shapes | **Implemented** | Existing Canvas 2D editor. |
| Pan/zoom and drawing coordinates | **Locally verified** | Existing coordinate and canvas tests. |
| Select, lasso, resize/rotate, group, lock, layer order, copy/paste, undo/redo | **Implemented** | Browser object-editing controls and local tests. |
| White canvas and background customization | **Implemented** | Existing board theme/paper controls. |
| Smart connectors, frames, multiple pages, minimap | **Not started** | Feature matrix records these as missing. |
| Image/PDF import and annotation | **Not started** | No import/annotation pipeline. |
| Keyboard/context tools and editable project export | **Implemented** | Existing local editor and `.likhio` format. |
| Large-board virtualization/performance | **Not started** | No representative thousands-object browser benchmark in this milestone. |

## Phase 3 — AI Air Writing

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Browser MediaPipe worker and local model/WASM | **Implemented** | Assets are prepared locally; inference runs in a Web Worker. |
| Explicit camera permission and local frames | **Locally verified** | Camera starts only by user action. No camera feed is sent to realtime transport. |
| Adaptive filtering presets and diagnostics | **Implemented** | Existing natural/smooth/precision controls and local metrics. |
| Personal calibration, pinch-to-write, robust gesture transitions/recovery | **Not started** | Physical handwriting testing is required. |
| Real-camera performance and Bengali handwriting quality | **Blocked** | No camera/device/user-study results are available. Do not claim these pass. |

## Phase 4 — Live classroom and collaboration

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Guest live-room creation/join | **Locally verified** | `/classroom/new` and `/classroom/[room]` issue short-lived host/guest tokens through server routes; local LiveKit two-context E2E verifies join. |
| Cloud Yjs board updates and participant presence count | **Implemented** | Local Supabase Realtime code exists for signed-in cloud boards; it does not provide a full meeting. |
| Presenter viewport, live cursors, chat, raised hands | **Partial** | Chat and hand raise work over LiveKit data; viewport follow, cursors, reactions, and presenter navigation are absent. |
| Viewer/editor permissions and host-authoritative controls | **Partial** | Host controls the shipped guest client through host-relayed Yjs updates; tests cover the UI path. A compromised client can bypass client-side drawing controls; server-side authorization needs a persistent collaboration service. |
| Audio/video/screen sharing and SFU | **Partial** | Local LiveKit E2E publishes fake microphone/camera and a generated display track, then checks remote video, presenter switching, and stop recovery. Mic is independent of shared system audio. Native full/window/tab picking and hosted SFU/TURN remain unverified. |
| Reconnect and current-state replay | **Locally verified** | E2E closes one guest’s LiveKit signaling socket, verifies recovery and host Yjs state replay. This does not measure packet loss or an external network outage. Cloud snapshot retry/conflict state survives browser restart locally; hosted conflict sync is not tested. |
| Local LAN room | **Not verified** | Loopback LiveKit only. Requires a teacher-side host, secure LAN context and actual different-device Wi-Fi/hotspot testing. |

## Phase 5 — Accounts and cloud

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Email auth/recovery/profile and local cloud-board foundations | **Implemented** | Existing Supabase SSR/browser code and additive migrations. |
| Team workspace, invite-link acceptance, member roles | **Locally verified** | Local SQL tests cover token hash, email matching, RLS and restricted role changes. Authenticated UI has not been verified with a signed-in browser session. |
| Google OAuth, hosted email verification/recovery, cloud sync across devices | **Blocked** | Needs hosted Supabase URL/key, Google OAuth configuration, mail sender, and production redirect URLs. |
| Cloud file uploads, comments, version restore, backups | **Not started** | Schema foundations do not equal finished user flows. |

## Phase 6 — Website and deployment

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Marketing routes and responsive shared shell | **Locally verified** | Homepage, Features, Solutions, Education, Templates, Pricing, Download, About, Contact, Help. |
| Login/signup/recovery/account/workspace routes | **Implemented** | Hosted OAuth/email and signed-in browser checks remain blocked. |
| Privacy/terms and join/live classroom routes | **Partial** | Classroom routes exist; privacy/terms pages remain absent. |
| Production build | **Locally verified** | `npm run build` passes; this is not a deployment test. |
| Staging/production, monitoring, security review, cross-device acceptance | **Blocked** | No staging credentials or public launch authorization configured. |

## Current verified checks

- Web: typecheck and lint pass with zero warnings/errors; 18 unit tests and 3 production E2E tests pass. The local LiveKit test includes generated screen tracks and presenter switching; exact simulation limits are recorded in `TEST_REPORT.md`.
- Local database: public schema lint passes and 38 pgTAP assertions pass.
- No actual two-device LAN session, physical camera quality trial, native screen-picker/system-audio run, hosted OAuth/email flow, hosted classroom, or staging/production workflow has been verified. See `REAL_DEVICE_TEST_PLAN.md` and `STAGING_SETUP_CHECKLIST.md`.

## Immediate implementation order

1. Test persistent cloud sync and conflict recovery with two authenticated browser profiles against hosted staging.
2. Finish classroom server-side drawing-role authorization, screen-share verification, network interruption and replay tests.
3. Build a separate teacher-side LAN host with trusted HTTPS and verify two real devices over Wi-Fi/hotspot offline.
4. Configure hosted Supabase, LiveKit and persistent Yjs infrastructure; run two-account auth/storage/RLS tests.
5. Complete remaining whiteboard/account gaps, then run staging acceptance, security/privacy/licensing review, and release checks.
