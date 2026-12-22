# Likhio web workspace

The browser product lives in this separate Next.js App Router package. The existing Python/PySide6 Windows app remains in the repository root. Start with `npm install` and `npm run dev`, then visit `http://127.0.0.1:3000`.

## Current browser slice

- A public Likhio homepage links to a functional local workspace and browser whiteboard.
- Guest boards are stored in IndexedDB in the current browser. No account is required to create one.
- In a production build, a service worker caches the guest workspace/board routes, same-origin app assets, and an offline fallback. The app reports origin storage usage and can request persistent browser storage; browser eviction and quota behavior still need offline acceptance testing.
- Offline Whiteboard Mode keeps edits local and pauses cloud sync. Low Bandwidth Mode batches Yjs vector updates and queues a revision-checked cloud snapshot for reconnect; it does not adapt or stream audio/video.
- Local Network Classroom and Online Live Classroom are unavailable. LAN use needs a teacher-side host and trusted secure-context setup; online classes need hosted signaling and media infrastructure. The current Yjs transport is not a classroom.
- A local Supabase foundation is available for email/password auth, password recovery, personal workspace profiles, local-board import, cloud board listing, and optimistic snapshot autosave. IndexedDB remains an offline copy.
- The canvas supports mouse/stylus ink, highlighter, eraser, sticky notes, text, shapes, single-object move, pan, cursor-anchored zoom, undo/redo, local auto-save, `.likhio` import/export, PNG export, and presentation mode.
- Air Writing asks for camera permission only after the user starts it. MediaPipe Tasks Vision, WASM, and the hand model are served from this site and inference runs in a Web Worker on the local CPU. Camera frames are passed to that worker only; the web app has no frame upload endpoint.
- Manrope, Hind Siliguri, and the official Likhio logo are local assets. shadcn/ui conventions and Radix Slot power the shared button primitive; Lucide supplies icons.

This is one browser product slice and a local SaaS foundation, not a complete production service. Signed-in workspace managers can create/rename team workspaces and create/revoke one-use invitation links that expire after seven days; acceptance requires the invited email. Owners manage admin roles and admins manage editor/commenter/viewer roles through checked RPCs. Automatic email delivery, member removal/owner transfer, folders, live cursor rendering, comments UI, complete cloud board controls, durable offline CRDT replay, payments, subscriptions, hosted Auth/OAuth, and production deployment remain incomplete.

## Local vision assets

`npm run dev` and `npm run build` run `scripts/prepare-vision-assets.mjs`, which copies the MediaPipe WASM runtime from the installed npm package into the ignored `public/mediapipe/wasm/` build assets. If the source hand model exists at `../models/hand_landmarker.task`, the script copies it to ignored `public/models/hand_landmarker.task`. Download the model with the repository's `scripts/download_hand_model.ps1` first when it is absent. Without it, the whiteboard still builds but the camera feature reports a local model error.

Webcam access requires localhost or a secure HTTPS origin. The user must activate Air Writing and grant the browser's camera permission. The worker uses CPU inference; the app does not record audio/video or send webcam frames to a server.

## Shared board files

The browser reads and writes the desktop prototype's `likhio-board` JSON format, schema version 1. The desktop loader now understands optional text-card fields (`background_color`, `text_width`, and `padding`); older desktop builds may display those as plain text. The browser imports the same local file with no account or server.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` from this directory. For local database verification, start Supabase, run `npx supabase db reset --no-seed`, `npx supabase db lint --local --schema public`, and `npx supabase test db`. See root `docs/AUTH_SETUP.md`, `docs/SAAS_DATABASE_SCHEMA.md`, `docs/SECURITY.md`, and `docs/DEPLOYMENT.md`. Hosted provider setup and production deployment are not verified.

## Dependency and model notices

Pinned direct web dependencies are listed in `package.json` and `package-lock.json`. `@mediapipe/tasks-vision` is published under Apache-2.0. Manrope and Hind Siliguri use OFL-1.1; their notices are included in `public/licenses/fonts/`. The hand model's upstream provenance and redistribution terms still need to be confirmed and documented before distribution; a local development copy does not settle that review.
