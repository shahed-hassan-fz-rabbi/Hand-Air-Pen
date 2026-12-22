# Likhio Web Completion Checklist

Audit started from `d6dd960` on 2026-12-22; this checklist includes the current uncommitted connectivity implementation. This is an implementation audit, not a launch claim. A feature is “Production verified” only after testing in the deployed environment with representative browsers/devices.

## Connectivity modes

| Mode | Current status | Runs where | What is missing |
| --- | --- | --- | --- |
| Offline Whiteboard | **In progress** | Browser | Board data uses IndexedDB and autosaves locally. A production service worker caches `/offline`, `/workspace`, `/board/new` and same-origin app assets; the workspace reports approximate origin storage and can request persistence. Cold offline reload, quota exhaustion, and recovery behavior still need browser verification. |
| Local Network Classroom | **Not started** | Requires teacher-side local host service; students use a browser | No host/signaling service, local URL/QR flow, room permissions, LAN reconnect, or two-device LAN test. Whiteboard synchronization, audio, screen sharing, and local-host certificate setup are absent. |
| Online Live Classroom | **Not started** | Browser plus hosted signaling/media infrastructure | Supabase Realtime/Yjs scaffolding supports board updates on some signed-in cloud boards; it is not a classroom. No guest rooms, meeting lifecycle, chat, participant controls, screen/audio/video, SFU, short-lived room tokens, or end-to-end session tests. |
| Low Bandwidth | **In progress** | Browser client plus cloud board transport | Yjs vector updates are batched and a latest local snapshot is queued for revision-checked cloud sync on reconnect. Unit coverage checks merged Yjs updates. No measured bandwidth, audio/video adaptation, classroom media controls, or network-loss integration test exists. |

### Hosting boundary

- **Can run entirely in-browser:** local whiteboard editing, IndexedDB documents, `.likhio`/PNG export, presentation playback after the app assets are available, and local MediaPipe Air Writing after explicit camera permission on a secure context.
- **Needs a local host service:** serving app assets with no internet, a join endpoint and QR target, room admission/permissions, WebSocket signaling, peer discovery, and classroom state routing for local Wi-Fi/hotspot sessions. Students do not need to install that host service.
- **Needs an online service:** internet-reachable signaling, secure short-lived room tokens, TURN/SFU media relay for dependable cross-network audio/video/screen sharing, and hosted account/cloud persistence. Service credentials must remain server-side.
- **Certificate constraint:** camera, microphone, and screen-capture APIs require a secure browser context. An HTTP private-LAN address is not a dependable secure context. The host certificate/trust onboarding must be solved and checked on target browsers before promising media sharing on LAN.

## Phase 1 — Guest workspace and persistence

| Feature | Status | Evidence / remaining work |
| --- | --- | --- |
| Start a board without an account | **Locally verified** | `/board/new` creates a browser-local board. |
| IndexedDB autosave and reopen | **Implemented** | `web/src/lib/board-store.ts`; persistence is per browser/device. Cold offline app-shell reopening still needs a service worker and browser verification. |
| Recent/all boards, thumbnails, starred, search, trash, restore | **Implemented** | Workspace UI and IndexedDB record state exist. |
| Import/export `.likhio`, export PNG | **Implemented** | Existing browser workspace/editor controls. |
| Rename and duplicate local boards | **Not started** | No board metadata CRUD controls. |
| Storage usage/quota reporting and write-failure recovery | **In progress** | Browser reports approximate origin storage and can request persistent storage; quota errors advise export/removing boards. No forced-quota test or durable recovery queue exists. |
| Preserve guest boards during sign-in/logout | **In progress** | Local copies remain on device and import is additive; login/register/logout migration acceptance tests are still required. |
| Offline app-shell/cache | **In progress** | Production-only service worker caches core guest routes and same-origin Next/font/MediaPipe/model assets. Not yet tested with the browser actually offline. |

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
| Guest live-room creation/join | **Not started** | No `/live/[roomId]` or `/join` guest session flow. |
| Cloud Yjs board updates and participant presence count | **Implemented** | Local Supabase Realtime code exists for signed-in cloud boards; it does not provide a full meeting. |
| Presenter viewport, live cursors, comments/chat, reactions, raised hands | **Not started** | No classroom channel model or UI. |
| Viewer/editor permissions and host-authoritative controls | **In progress** | Workspace role RPCs are protected; live-room permissions are absent. |
| Audio/video/screen sharing and SFU | **Blocked** | Requires secure signaling/media infrastructure and service credentials. |
| Reconnect and current-state replay | **In progress** | Local snapshot writes use revision checks, but no durable realtime offline queue or multi-device recovery test exists. |
| Local LAN room | **Not started** | Requires host service and actual different-device testing on a Wi-Fi/hotspot network. |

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
| Privacy/terms and join/live classroom routes | **Not started** | No published legal pages or class routes. |
| Production build | **Locally verified** | `npm run build` passes; this is not a deployment test. |
| Staging/production, monitoring, security review, cross-device acceptance | **Blocked** | No staging credentials or public launch authorization configured. |

## Current verified checks

- Web: typecheck passes, 14 unit tests pass, final production build passes, lint has 0 errors and 7 board/canvas warnings. A local production-browser smoke check confirmed the four mode cards and storage panel render; it did not take the browser offline.
- Local database: public schema lint passes and 38 pgTAP assertions pass.
- No actual two-device LAN session, guest live class, physical camera quality trial, hosted OAuth/email flow, hosted classroom, or staging/production workflow has been verified.

## Immediate implementation order

1. Complete the guest offline workflow: cold reopen, service-worker asset caching, storage indicator/quota handling, rename, duplicate, and recovery.
2. Add low-bandwidth queue/batching for vector updates and reconnect to a revision-checked cloud snapshot without overwriting conflicts.
3. Build the standalone local host service and browser join flow; verify actual LAN access with separate devices before calling it supported.
4. Build guest/online classrooms with server-authoritative sessions and a WebRTC/SFU boundary.
5. Finish the remaining whiteboard and account gaps, then stage and run the mandatory acceptance tests.
