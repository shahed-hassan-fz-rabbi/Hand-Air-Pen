# Changelog

# Unreleased — Professional refinement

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
