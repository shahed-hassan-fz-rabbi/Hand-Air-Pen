# Likhio feature matrix

Status is based on the checked-in code, not the product brief. **Implemented** means an end-to-end local path exists; **Partial** means only a limited version exists; **Planned** means assigned to a later milestone; **Missing** means there is no working implementation or committed milestone for it.

## Web-first product

| Product area | Feature | Status | Current implementation / gap |
| --- | --- | --- | --- |
| Public website | Branded responsive homepage | Partial | Responsive Likhio homepage has a local-first board preview, shared product navigation and footer; copy and release links still need product/legal review. |
| Public website | Session-aware auth navigation | Partial | The navbar follows browser Supabase session changes and shows guest registration/login or signed-in workspace/account/sign-out actions. Mobile guest navigation is browser-tested; hosted signed-in and sign-out sessions remain unverified. |
| Public website and browser app | Responsive layouts | Partial | 20 routes pass browser viewport checks at 320, 390, 768, 1024, and 1440px. Workspace, whiteboard, and classroom start also pass landscape and tablet checks; physical devices and authenticated account views remain unverified. |
| Public website | Interactive live Air Writing demo | Planned | Air Writing works inside the browser board after explicit camera activation; no homepage demo flow. |
| Public website | Features, solutions, education, templates, pricing, download, about, contact, and help | Partial | Dedicated responsive routes exist. Three template starters work; pricing, public download, and customer support are explicitly unavailable until their services are ready. Tutorials and legal pages remain absent. |
| Browser workspace | Guest use without signup | Implemented | Temporary boards work locally in the current browser without an account. |
| Browser workspace | Recent, starred, search, and trash views | Partial | IndexedDB dashboard supports local boards, search, favorites, trash, restore, and a native confirmation before permanent deletion; responsive navigation and board lifecycle have production-browser coverage. Signed-in users can also list cloud boards. Team scopes and cloud trash/star controls are not in the UI. |
| Browser workspace | Email/password auth and Google sign-in flow | Partial | SSR cookie setup, signup, signin, recovery, callback, and OAuth initiation exist. Local email tests are possible; hosted Google credentials and delivery are unconfigured. |
| Browser workspace | Teams, invitations, folders, sharing roles, subscriptions | Partial | Signed-in managers can create/rename team workspaces, inspect accepted members, create/revoke seven-day email-locked invite links, and manage roles through checked RPCs. Owners control admin roles; admins manage editor/commenter/viewer roles. Automatic email delivery, member removal, owner transfer, folders, team boards, billing, and subscription UI are absent. |
| Browser canvas | Cloud board import and optimistic snapshot autosave | Partial | IndexedDB now persists pending sync intent, the last common snapshot, and both sides of revision conflicts. Merge, keep-device, and use-cloud choices retain a local conflict backup. No two-account hosted conflict/reconnect test has run. |
| Browser connectivity | Offline Whiteboard Mode | Partial | Production Edge E2E cold-reopens a guest workspace after a browser restart with network offline, opens/edits/exports a saved board, and initializes MediaPipe from cached model/WASM assets with a fake camera. Storage eviction/quota and physical-camera recovery remain untested. |
| Browser connectivity | Low Bandwidth Mode | Partial | Cloud snapshot intent is persisted in IndexedDB; transient save and conflict-fetch failures retry with capped backoff while conflicts preserve both snapshots. Supabase Realtime batches stay within a bounded message size and retry transient send failures with capped exponential backoff; remote messages are size-checked before decode. Classroom Yjs deltas are merged over a 32 ms window normally and 100 ms in low-bandwidth mode; audio stays independent. LiveKit local connection-quality events lower an active camera to 180p/10 fps after poor/lost quality and restore it after five steady seconds. No real bandwidth test, student-network-specific adaptation, or physical recovery test exists. |
| Browser connectivity | Local Network Classroom | Partial | A loopback-only Docker LiveKit development service and browser guest route work on one laptop. No teacher-side LAN service, internet-free multi-device reachability, trusted certificate setup, or real Wi-Fi/hotspot test exists. |
| Browser connectivity | Online Live Classroom | Partial | Local two-context E2E has covered guest host/join, copied link/QR, Yjs board sync both directions, host drawing toggle, fake mic/camera, chat, hand raise, participant removal, end-for-everyone, signal reconnect/state replay, generated screen-track playback, two-presenter switching, simulated track-ended recovery, and in-app stop-share. Presenter follow now shares world-center/zoom across differently sized viewports; guests can pause/resume following and the host can bring everyone to the current view. Protocol and coordinate unit tests pass, but this change has not been exercised in a live two-context classroom because Docker/LiveKit is unavailable in this environment. Server route tests cover host authorization, join/create validation, management actions, and errors; token responses are non-cacheable and credential-bearing LiveKit URLs are rejected. Yjs packet assembly now bounds per-update/queued memory, expires partial updates, isolates senders, and validates control messages. Native browser picker actions for full screen/window/tab and system audio remain physical/browser-specific checks. Hosted LiveKit, external networks, physical devices, durable room history, waiting room, and production security tests remain. |
| Browser canvas | Infinite-feeling Canvas 2D workspace, pan, cursor zoom, touch pinch | Implemented | World/screen transforms, pointer navigation, and pointer-centered zoom are active. The shell and tools reflow for phone, tablet, short landscape, and desktop viewports; touch-device usability still needs physical-device validation. |
| Browser canvas | Pen/stylus ink, highlighter, eraser, shapes, text, sticky notes | Implemented | Local vector objects share rendering, history, and `.likhio` persistence. |
| Browser canvas | Multi-select, lasso, move, resize, rotate, duplicate, copy/paste, group, lock, layers, context menu | Partial | Multi-selection, lasso, handles, keyboard clipboard actions, grouping, lock state, layer controls, and contextual actions are implemented; smart alignment and grid snapping are not. Desktop interactions do not yet expose the full transform set. |
| Browser canvas | Editable strokes and contextual object properties | Partial | Selection properties support ink color/width, text/card properties, lock, rotation, and layer order; point-by-point path editing is not present. |
| Browser canvas | Background customization, light/dark chrome, fullscreen/focus | Partial | Paper color/pattern and chrome theme controls work locally; fullscreen is available. OS theme following and mobile fit-on-open refinement remain. |
| Browser canvas | Local autosave, undo/redo, `.likhio`/PNG export, presentation | Implemented | IndexedDB is the browser persistence layer; exports are local. |
| Browser canvas | Real-time collaboration, comments, version history, PDF annotation | Partial | Cloud boards use Yjs over private Supabase Broadcast; guest classrooms use host-relayed Yjs updates over LiveKit data. Snapshot conflict state is durable locally, but persistent hosted Yjs sync, live cursors, comment UI, version browser, and PDF import remain. |
| Browser Air Writing | Local MediaPipe worker and explicit camera permission | Partial | Same-origin model/WASM and worker adapter are implemented and initialized offline in Playwright with a fake camera. Physical-camera and low-end device validation remain. |
| Browser Air Writing | Zoom/pan coordinate mapping, adaptive filter, sensitivity presets, local diagnostics | Implemented | Natural/Smooth/Precision presets and local camera/tracking/render metrics are exposed; camera hardware validation and calibration remain outstanding. |
| Browser Air Writing | Gesture navigation, handwriting OCR, Bengali/English recognition | Planned | Only guarded draw/hover ink exists; no recognition or navigation gestures. |
| Desktop/web integration | Shared brand, project JSON, local import/export | Partial | Version 1 `.likhio` JSON is shared; additive styling, editing metadata, and stable object IDs round-trip. Cloud sync exists for signed-in browser boards, but desktop cloud sync is not implemented. |
| Platform | Local Supabase schema, RLS, private storage, realtime access rules | Partial | Additive local migrations and 38 pgTAP assertions cover account isolation, board revisions, team workspace access, invitation behavior, and restricted direct write grants. Hosted project, production operations, automatic invitation delivery, and release security review are outstanding. |
| Platform | Deployment | Planned | Vercel and hosted Supabase configuration is documented; no public project or deployment was created. |

## Windows desktop — canvas engine

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Infinite canvas | Implemented | The scene grows ahead of the visible viewport as pan/zoom approaches its current extent; there is no page boundary. |
| Editable vector rendering | Implemented | Strokes, text, and basic shapes are editable scene items in a Qt graphics scene. |
| High-performance large-board rendering | Partial | View culling and a BSP index are enabled and synthetic benchmarks cover up to 10,000 simple objects; mixed-stroke and target-laptop profiling remains. |
| World/screen transforms | Implemented | Shared floating-point adapter maps world, viewport, and normalized camera coordinates. |
| Zoom centered under cursor | Implemented | Ctrl+wheel/pixel zoom preserves the world point under the pointer. |
| Mouse wheel navigation | Implemented | Wheel notches pan; Ctrl+wheel zooms around the cursor. |
| Touchpad navigation | Implemented | Pixel-delta pan/zoom stays continuous. |
| Spacebar drag-to-pan | Implemented | Space+drag works on focused canvas; losing focus clears the held-space state. |
| Multi-object selection | Partial | Rubber-band selection and one undoable multi-item move work; desktop resize/rotate handles are absent. |
| Lasso selection | Planned | Browser has freeform lasso; no desktop lasso path. |
| Resize and rotate | Partial | Browser selection has resize and rotation handles; desktop exposes stored rotation metadata but no visual handles. |
| Drag and drop | Planned | No import/drop target. |
| Smart alignment guides | Planned | No guide detection or rendering. |
| Snap to grid | Planned | Paper grids are visual only. |
| Group and ungroup | Partial | Desktop context menu stores shared group IDs and selects grouped objects together; browser grouping is available. Group-specific hierarchy and cross-platform group operations need further validation. |
| Object locking | Partial | Desktop right-click Lock/Unlock prevents movement; browser lock state is editable. |
| Layer ordering | Partial | Desktop and browser expose front/back actions and persist numeric z-order; a layer panel is absent. |
| Bring forward / send backward | Partial | Contextual front/back commands are available on both platforms; fine-grained one-step ordering is not. |
| Duplicate, copy, paste, delete | Partial | Desktop supports context-menu duplicate/delete; browser also supports keyboard copy/paste. System clipboard interoperability and desktop keyboard clipboard are absent. |
| Context menus | Partial | Desktop and browser show object actions when selection exists; menus need further keyboard and touch coverage. |
| Command-based undo/redo | Implemented | `QUndoStack` backs drawing, erasing, multi-item movement, duplicate, lock, group, and layer commands. |
| Mini map | Planned | No overview navigation panel. |
| Frames and pages | Planned | One open board per document; no frames or page list. |
| Auto-save and crash recovery | Partial | A local recovery file is written; recovery is not versioned or multi-board. |
| Editable project format | Implemented | Versioned `.likhio` JSON stores local vector objects and paper settings. |
| Viewport culling and spatial index | Implemented | Qt view culling and BSP depth 12; 1,000/5,000/10,000-object query/render benchmarks are checked in. |
| Thousands-of-objects performance target | Partial | Synthetic query/render measurements exist; this is not a low-end laptop or complex mixed-object result. |

## Windows desktop — creation tools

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

## Windows desktop — air writing and AI

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Local OpenCV + MediaPipe hand tracking | Implemented | User-started local camera worker; no frame recording or upload. |
| Air ink as editable vector objects | Implemented | Air strokes use the same scene item and undo stack as mouse strokes. |
| Air writing under zoom and pan | Implemented | Camera and mouse inputs use the same floating-point world/viewport mapper. |
| Guided calibration and motion filtering | Implemented | Local four-area calibration and One Euro filtering. |
| Adaptive jitter reduction | Implemented | One Euro smoothing adjusts responsiveness with motion speed; strength and handwriting quality still need real-user tuning. |
| Intelligent pen-up and pen-down detection | Implemented | Gesture dwell/hysteresis controls draw state, and tracking loss ends an active stroke. |
| Personal handwriting calibration | Planned | Current four-area calibration maps camera position; it does not learn an individual's writing style or speed. |
| Sub-pixel fingertip precision | Partial | Floating-point mapping and OpenCV fixed-point raster support preserve fractional coordinates; sensor precision has not been measured. |
| Low-latency tracking | Partial | Local processing and filter microbenchmarks exist; camera-to-ink latency and live frame rate have not been measured. |
| Low-end laptop optimization | Partial | Camera defaults to 640×480 local CPU inference; representative target-device profiling is outstanding. |
| Hand movement prediction | Partial | A Kalman prediction option is prototyped; synthetic prediction at 20 ms increased error, so it is not enabled by default. |
| Filter and curve benchmark | Implemented | Synthetic comparisons cover One Euro, Kalman, EMA, Bezier, Catmull-Rom, and linear interpolation; see `TEST_REPORT.md`. |
| Gesture-controlled navigation/actions | Partial | Draw/hover/erase/pause state exists; zoom, selection, and page gestures do not. |
| Gesture safety guards | Partial | Dwell/hysteresis exist; gesture-to-command confirmation is limited. |
| Intelligent shape recognition | Planned | No shape classifier. |
| Bengali/English handwriting recognition | Planned | Freeform ink only; no OCR or script-aware recognition. |
| Handwriting to editable text | Planned | No offline handwriting recognition model. |
| Offline AI processing | Partial | MediaPipe hand tracking runs locally; board language/vision assistants are not implemented. |
| Board summarization | Planned | No summarizer. |
| Sticky note clustering | Planned | Sticky notes and clustering are not implemented. |
| AI diagram generation | Planned | No diagram generation service. |
| AI mind maps | Planned | No mind map object or generation service. |
| AI quiz generation | Planned | No quiz generator. |
| AI math assistance | Planned | No math assistant. |
| Translation | Planned | No translation service. |
| Smart lecture notes | Planned | No lecture note workflow or summarizer. |

## Windows desktop — collaboration and teaching

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Offline board editing | Implemented | Local files and recovery; no network dependency for the workspace. |
| Real-time multi-user editing | Planned | No collaboration transport or shared operation model. |
| WebSocket transport and CRDT/conflict resolution | Planned | No server or conflict-resolution layer. |
| Live collaborator cursors | Planned | No presence system. |
| Board sharing links and QR joining | Planned | No sharing or join flow. |
| Guest access and owner/editor/commenter/viewer roles | Planned | No authentication or permissions. |
| Comments and replies | Planned | No comment model. |
| Follow presenter / bring everyone to presenter | Planned | No presenter-follow controls. |
| Voting sessions, countdown timer, emoji reactions | Planned | No session interaction tools. |
| Board version history and cloud synchronization | Planned | No remote storage or board history. |
| Presentation mode | Implemented | Full-screen canvas presentation view. |
| Teacher and student modes | Planned | No classroom roles. |
| Screen and microphone recording | Planned | No recording workflow or consent/storage controls. |
| Camera overlay | Partial | A local hand-tracking preview exists as a floating panel; no classroom/presentation overlay. |
| PDF annotation | Planned | PDF export exists; PDF import/annotation does not. |
| Spotlight and laser pointer | Planned | No spotlight or laser pointer tool. |
| Board replay | Planned | No event history or playback. |
| Interactive classroom sessions | Planned | No classroom session service. |

## Distribution and privacy

| Feature | Status | Current implementation / gap |
| --- | --- | --- |
| Camera frames remain local by default | Implemented | Camera starts only from user action; frames are not recorded or uploaded. |
| Dependency-free Windows installation | Implemented | PyInstaller bundles Python, Qt, OpenCV, MediaPipe, model, fonts, and license files; Inno Setup installer smoke-tested. |
| Production signing and distribution review | Planned | Current installer is unsigned; licensing, privacy, security, and device coverage reviews remain. |
| C++/native production implementation | Planned | Python is retained for prototyping; production native work depends on representative profiling and measured need. |
