# Changelog

## Unreleased — responsive web layout pass

- Increase mobile navigation tap targets to at least 44px.
- Expand responsive browser checks across 20 website/app routes, including workspace, board editor, auth/account routes, offline page, and classroom start at phone, tablet, landscape, and desktop sizes.
- Capture mobile, tablet, and desktop workspace/whiteboard screenshots; verify compact landscape toolbars remain reachable through horizontal scrolling.

## Unreleased — session-aware website navigation

- Connect the marketing header to Supabase session changes. Guests see Sign in/Create account; signed-in users see Workspace, Account settings, and Sign out.
- Add a visible sign-out error state, pending-session feedback, and accessible mobile menu state.
- Extend the mobile browser test to verify the account creation route and keep generated Playwright reports out of ESLint source scans.

## Unreleased — website usability pass

- Add production-browser coverage for 15 marketing, auth, workspace, and classroom-start routes at 320, 390, 768, 1024, and 1440px; check mobile navigation, page errors, and horizontal overflow.
- Require an accessible native confirmation dialog before a board is permanently removed from Trash; add coverage for cancel and confirm paths.
- Clarify that the homepage board art is an example layout, and make team/classroom availability copy match the current hosted-service limits.

## Unreleased — presenter follow

- Share the classroom camera as a world center and zoom level so students on different screen sizes can follow the same board area.
- Add guest follow pause/resume and a host control to bring everyone to the current presenter viewport.
- Stop guest follow when they pan or zoom manually; do not echo host camera updates back into the room.
- Validate and throttle viewport control packets; add coordinate and protocol tests. Live multi-context classroom behavior is not verified in the current environment.

## Unreleased — screen sharing and staging preparation

- Add a shared-screen presentation stage that makes remote screen tracks readable alongside the collaborative board, with presenter selection when multiple participants share.
- Request browser-supported screen audio and tab surface switching while leaving microphone permission and transmission as a separate user-controlled setting.
- Synchronize screen-share UI with LiveKit publication/end events so browser-native stop and in-app stop recover the stage and button state.
- Adapt active camera capture from LiveKit local connection quality with a 1.2-second low-quality entry delay and 5-second recovery delay; leave microphone and reliable Yjs vector traffic independent.
- Coalesce classroom Yjs updates over 32 ms normally and 100 ms in Low Bandwidth mode before sending reliable room packets.
- Add local Playwright coverage for synthetic screen publication/playback, presenter switching, browser-ended track recovery, and stop; capture desktop and simulated mobile viewport evidence.
- Add `REAL_DEVICE_TEST_PLAN.md` and `STAGING_SETUP_CHECKLIST.md`; document Vercel, Supabase, LiveKit boundaries, exact runtime environment variables, and the missing durable Yjs provider. No hosted services or physical-device claims were made.

# Unreleased — Professional refinement

- Verify production PWA cache installation, migration cleanup, offline guest cold reopening, local board edit/export, and offline MediaPipe model/WASM startup with Playwright fake media.
- Persist pending cloud sync state and common/local/remote snapshots in IndexedDB; add explicit Yjs merge, keep-device, and use-cloud conflict recovery choices.
- Add LiveKit guest classroom APIs and browser route for short-lived host/guest access, copied invite/QR, Yjs vector board sync, host drawing controls, chat, hand raise, mic/camera/screen controls, participant removal and meeting end.
- Add a loopback-only Docker LiveKit development setup and local classroom E2E coverage for signaling reconnect and Yjs replay. Hosted services, LAN hosting, physical camera behavior and screen-share playback remain unverified.
- Resolve all seven existing ESLint warnings. Add Playwright to the web package; 15 unit tests and 3 production E2E scenarios pass with local LiveKit development configuration.
- Add `DEPLOYMENT_READINESS_REPORT.md` and update the feature matrix, web completion checklist, roadmap, progress log and test report with measured status and external setup requirements.

- Add shared marketing navigation and dedicated Features, Solutions, Education, Templates, Pricing, Download, About, Contact, and Help Center pages. Mark paid plans, public installer downloads, and customer support as unavailable until their services are configured.
- Add team workspace management with atomic creation, manager-only renaming, accepted-member counts, and local RLS tests. Managers can create/revoke email-locked, seven-day invite links for editor/commenter/viewer roles; automatic email delivery remains unavailable.
- Add checked team member role management. Owners control admin grants; admins can manage editor/commenter/viewer roles. Revoke direct writes that could change workspace ownership, escalate workspace memberships, or bypass invitation token creation.
- Refine the responsive homepage, dashboard, account/auth screens, and whiteboard shell with shared spacing, typography, focus, hover, and button states; collapse homepage navigation at tablet widths and clarify local-first preview behavior.
- Add a local Supabase SaaS foundation with profile/workspace/board/version/access tables, private storage policies, and private Realtime authorization rules.
- Add SSR email/password authentication, password recovery, Google OAuth initiation, account profile settings, typed account deletion, and idempotent import of local `.likhio` boards.
- Add optimistic cloud snapshot autosave that keeps the IndexedDB copy and reports revision conflicts; hosted OAuth, email delivery, live cursors, and deployment remain unconfigured.
- Add a Yjs board adapter with stable IDs for legacy items, private Realtime Broadcast updates, and participant presence count for cloud boards.
- Add `AUTH_SETUP.md`, `DEPLOYMENT.md`, `SECURITY.md`, and `SAAS_DATABASE_SCHEMA.md`; deployment remains documentation only.

- Add browser multi-object selection, lasso, resize/rotate handles, object clipboard shortcuts, grouping, locking, layer order, and contextual editing controls.
- Add desktop batch movement history and right-click duplicate, group/ungroup, lock/unlock, layer order, and delete actions.
- Preserve optional rotation, lock, group, and layer metadata in shared `.likhio` documents; test a shared browser fixture through desktop round-trip.
- Add browser Air Writing sensitivity presets and an opt-in local diagnostics panel.
- Refine responsive homepage/workspace/board layouts, mobile tool docks, theme and paper controls, and fix first-paint recovery after React Strict Mode cleanup.
- Wrap the complete phone whiteboard tool set, keep short-height controls reachable, and constrain board settings, context menus, and text editing to the viewport; reflow board actions through tablet widths.
- Allow an explicit `LIKHIO_BUILD_PYTHON` interpreter for reproducible Windows builds when `.venv` uses a different Python ABI.

## 0.2.0 — Likhio Board prototype

- Apply the supplied Likhio wordmark and Mist & Lagoon design system.
- Add a PySide6 canvas-first desktop workspace around the existing OpenCV/MediaPipe and handwriting core.
- Add editable vector tools, local undo/redo, per-board background patterns, local projects/recovery, and PNG/PDF export.
- Add English/Bengali UI, bundled Manrope/Inter/Hind Siliguri fonts, camera preview/status, and guided writing-area calibration.
- Package the UI, Python/CV runtime, fonts, and hand model in the Windows installer.

## 0.1.0 — AirPen core prototype

- Add a camera-independent gesture and digital ink research core.
- Add an optional local OpenCV/MediaPipe camera demo and synthetic filter/spline comparison.
