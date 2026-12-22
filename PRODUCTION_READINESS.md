# Likhio commercial production readiness

This checklist reflects the current working tree, based on `1beec12`, on 2026-12-22. It is a working status record, not a release claim. “Production verified” means validated against hosted services and representative user hardware; none of the SaaS phases currently meet that bar.

## Status key

- **Completed** — an end-to-end local implementation exists.
- **In progress** — part of the intended flow works, with named gaps below.
- **Remaining** — no complete implementation is present yet.
- **Blocked** — needs an external account, credential, hardware, or release decision.
- **Tested** — the listed local test or review has passed.
- **Production verified** — exercised against the intended hosted service or release device. No SaaS capability is production verified.

## Current release posture

Likhio is a local-first prototype with a partial browser product, a Windows prototype installer, and a local Supabase foundation. It is not ready for commercial launch. Existing automated checks pass locally; hosted identity, cloud operations, collaboration, representative camera testing, release licensing, and code signing remain open.

## Phase 1 — Frontend

- **Completed:** Responsive homepage, guest workspace, browser whiteboard, sign-in/sign-up, password recovery, account profile settings, local marketing routes, team workspace creation/renaming, and membership counts.
- **In progress:** Marketing content now documents the actual local product; templates link to three working local starters. Managers can create/revoke email-locked, one-use workspace invitation links; owners/admins can change permitted member roles. The authenticated UI has not been exercised with a real account-backed browser session.
- **Remaining:** Workspace management still needs automatic invite delivery, member removal/owner transfer, and team board controls. Also pending: cloud board management, notifications, subscription UI, full template library, tutorial content, and legal pages.
- **Blocked:** Public download hosting and customer contact destination are not configured. Paid plans have no approved commercial terms or service.
- **Tested:** Browser typecheck, 13 unit tests, lint (0 errors, 7 existing warnings), 9 new marketing routes at 375px, mobile navigation at 320px, desktop feature page at 1280px, and production build. Authenticated workspace UI still needs account-backed browser testing.
- **Production verified:** No deployed website or external account flow.

## Phase 2 — Backend

- **Completed:** Additive Supabase migrations define profiles, personal/team workspaces, membership roles, boards, versions, board permissions, private assets, invitations, subscriptions, and notifications. Row-level security, atomic team-workspace creation, manager-only rename, token-hashed invitation creation, email-checked one-use acceptance, checked role changes, restricted direct table writes, storage policies, revision-checked board writes, and Yjs transport scaffolding exist.
- **In progress:** Email/password auth, recovery/callback routes, account profile edits, guest-board import, cloud board listing and snapshot writes when local Supabase is configured; authenticated invite and role controls are wired to local RPCs.
- **Remaining:** Hosted configuration, email verification/delivery, Google provider setup and end-to-end auth testing, member removal/owner transfer, upload workflows, notification workflows, cloud trash/star controls, backup/restore runbooks and drills, conflict recovery, and production security review.
- **Blocked — exact configuration needed:** Hosted Supabase project URL and publishable key; Google OAuth client ID/secret in Supabase Auth; a verified email sender/domain and SMTP or Resend credentials; production redirect URLs. Never commit service-role or provider secrets.
- **Tested:** Local migrations, public-schema lint, and 38 pgTAP assertions, including invitation token hashing, email matching, acceptance/replay rejection, role constraints, and direct privilege revocation; browser auth and board tests described in `TEST_REPORT.md`.
- **Production verified:** No hosted Supabase project or real email provider tested.

## Phase 3 — Whiteboard

- **Completed:** Browser and desktop local vector canvas, pan/zoom, pen, highlighter, eraser, text, sticky notes, basic shapes, local history, `.likhio` import/export, and presentation mode. Browser selection, lasso, resizing/rotation, grouping, locking, layer order, and context actions exist.
- **In progress:** Cross-platform document compatibility, local-first cloud snapshots, and responsive browser editing.
- **Remaining:** Smart connectors, frames/pages, object/layer panels, smart alignment, grid snap, image/PDF import and annotation, richer template management, robust crash recovery, desktop resize/rotate handles, and mixed-object performance testing.
- **Blocked:** None for local code work; hosted asset storage is blocked on Phase 2 configuration.
- **Tested:** Shared `.likhio` fixtures and local canvas/transform/history tests.
- **Production verified:** No multi-device or representative-device review.

## Phase 4 — AI Air Writing

- **Completed:** Local OpenCV/MediaPipe desktop tracking and browser MediaPipe Tasks Vision worker; explicit user camera start; adaptive filter presets; shared canvas coordinate mapping; local diagnostics.
- **In progress:** Stroke smoothing, transition handling, recovery, and usable camera controls.
- **Remaining:** Personal calibration, pinch-to-write, measurable motion prediction and gesture intent, quality-tuned Bengali handwriting recognition, sustained performance/latency evaluation, and low-end-device optimization.
- **Blocked:** Real-camera verification needs an available camera and explicit user permission; representative device targets/data are not supplied.
- **Tested:** Synthetic landmark, gesture, filter, interpolation, and coordinate tests. No physical camera test is claimed.
- **Production verified:** No.

## Phase 5 — Desktop and web integration

- **Completed:** Shared versioned `.likhio` document format and local import/export between applications.
- **In progress:** Browser cloud board snapshot sync and preservation of local copies.
- **Remaining:** Shared account/session on desktop, desktop cloud sync, offline operation queue, deterministic conflict resolution, and cross-device round trips.
- **Blocked:** Shared auth and sync require Phase 2 hosted configuration plus desktop security design.
- **Tested:** Browser/desktop shared fixture round trip.
- **Production verified:** No.

## Phase 6 — Collaboration

- **Completed:** Yjs update adapter, private Supabase Broadcast transport, authorization rules, and participant presence count in code.
- **In progress:** Local update transport and cloud snapshot revision checks.
- **Remaining:** Live cursors, board share links, permission management UI, comments/replies, automatic invitation delivery, reconnect/replay semantics, multi-device tests, and restorable version history.
- **Blocked:** Hosted Realtime project and at least two test accounts/devices are needed for end-to-end verification.
- **Tested:** Local Yjs adapter tests and migration policy tests.
- **Production verified:** No hosted collaboration session.

## Phase 7 — Business features

- **Completed:** Subscription and usage tables exist in the local schema only.
- **In progress:** None of the customer-facing billing/admin flows.
- **Remaining:** Admin authorization/UI, user management, approved plans, billing portal, license issuance/validation, payment sandbox/webhooks, usage reporting, customer support and application update service.
- **Blocked:** Approved plan terms, business identity, admin policy, payment-provider sandbox credentials, and support channel.
- **Tested:** Database constraints/policies only where covered by local SQL tests.
- **Production verified:** No.

## Phase 8 — Deployment and release QA

- **Completed:** Local browser production build; local Windows installer smoke test is recorded in `TEST_REPORT.md`.
- **In progress:** Responsive and local regression coverage.
- **Remaining:** CI/CD, hosted staging, integration/data-isolation tests against staging, accessibility/security/privacy review, device and camera matrix, package-size optimization, dependency/model licensing review, signed installer, upgrade/uninstall tests, support/update plan, monitoring and rollback.
- **Blocked — exact configuration needed:** Vercel project and domain/DNS; hosted Supabase configuration above; Windows code-signing certificate and signing identity; approved release channel.
- **Tested:** Browser 13 unit tests, Windows 29 unit tests, 38 local Supabase pgTAP assertions, local build/installer checks per `TEST_REPORT.md`.
- **Production verified:** No staging or production environment exists.

## Release gates

- [ ] Hosted authentication, email verification, recovery and account isolation pass against staging.
- [ ] Boards, uploaded assets, invitations, sharing roles, notifications, version restore, backup and recovery pass integration tests.
- [ ] Browser and Windows clients pass cross-platform and offline/conflict round trips.
- [ ] Live collaboration passes two-account, two-device reconnect and authorization tests.
- [ ] Camera and handwriting quality are measured on named devices with user consent; Bengali recognition claims are backed by held-out data.
- [ ] Accessibility, privacy, security, dependency/model licensing and data-retention reviews are complete.
- [ ] Signed installer installs, upgrades, launches, recovers data, and uninstalls on supported Windows versions.
- [ ] Staging monitoring, rollback, support and incident procedures are documented and exercised.
- [ ] Production release is approved; no service purchase or public launch occurs without that approval.
