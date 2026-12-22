# Likhio web deployment readiness

Audit date: 2026-12-22. This is a readiness report, not a deployment approval. No hosted services were configured or launched during this milestone.

## Current engineering state

| Area | Status | Evidence / blocker |
| --- | --- | --- |
| Next.js web build | Locally verified | Production build, typecheck, zero-warning lint, 17 unit tests, and 3 production E2E tests pass. |
| Offline guest workspace | Locally verified | Edge cold-restart/offline E2E reopens, edits, and exports an IndexedDB board; service-worker app/model/WASM cache and version cleanup are exercised. Quota/eviction is not tested. |
| Supabase schema and RLS | Local tests pass | Four migrations and 38 pgTAP assertions pass locally. No hosted project, two-account hosted browser check, email, Google OAuth, or hosted storage policy has been verified. |
| Classroom signaling/media | Local only | LiveKit server v1.14.1 runs in loopback Docker. Automated Edge contexts verify guest room, Yjs vector sync, fake mic/camera, chat, hand raise, removal/end, signal reconnect/replay, generated screen playback, presenter switching, and stop/recovery. Native picker choices, system audio, internet paths, external TURN and production load remain. |
| Adaptive media | Partially implemented | Local LiveKit quality events reduce active camera to 180p/10 fps on sustained Poor/Lost and restore to 180p/20 fps after Good/Excellent stabilizes. No real packet-loss or cross-network benchmark is available. |
| Persistent collaborative state | Incomplete | Classroom Yjs state is synchronized through LiveKit data packets and stored in each participant’s IndexedDB. A durable hosted Yjs service and recovery after all participants leave are not implemented. |
| Local Network Classroom | Not verified | The LiveKit compose setup binds to loopback. It does not serve the web app/signaling to Wi-Fi students, provide trusted HTTPS, or prove internet-free multi-device joining. |
| Observability/operations | Missing | No production error monitoring, alerting, backup restore drill, incident response, or uptime measurement is configured. |
| Release/deployment | Not deployed | No Vercel staging project, custom domain, public release, production secrets, or user data migration was used. |

## Hosting architecture decision from source audit

- Vercel can host the Next.js app and short-lived API routes for LiveKit room/token authorization. It does not host the LiveKit media relay or a persistent WebSocket process.
- LiveKit Cloud is the external online signaling/SFU/TURN layer for multi-network microphone, camera, screen and room data. The current local LiveKit container binds only to loopback.
- The current classroom board relay sends Yjs updates over LiveKit reliable data packets and saves local IndexedDB snapshots at each participant. This supports the active room but is not a durable room history after all clients leave.
- Signed-in cloud boards use the existing Supabase snapshot/Realtime path. No separate Yjs WebSocket provider is wired into this web app. A dedicated long-lived host is only required if staging must preserve/replay CRDT room state independently of participant snapshots; Vercel alone is not that host.
- The current source has no Redis, S3-compatible storage, or monitoring-provider integration. Do not provision those as if connected. Shared guest rate limiting and operational telemetry remain production gaps.

## Required external configuration

### Supabase hosted project

1. In the Supabase dashboard, create or select the staging project. Use its **Connect** dialog or **Settings → API Keys** for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. Apply the reviewed files in `web/supabase/migrations/` to staging with the Supabase CLI linked to the intended project. Do not reset an existing hosted database. Run `supabase db lint --schema public` and `supabase test db` against staging before browser acceptance.
3. In **Authentication → URL Configuration**, set the staging site URL and exact redirect allowlist for `/auth/callback`, `/auth/reset-password`, and `/invite/accept` on that domain.
4. In **Authentication → Providers → Google**, configure Google OAuth only after the staging domain exists. Google Cloud Console → **APIs & Services → Credentials** must use the callback URL shown by the Supabase provider page; add the staging site as an authorized origin where requested.
5. In **Authentication → SMTP Settings**, configure an approved mail sender for verification, recovery and invitations. Verify the sending domain and templates before inviting real users.
6. In **Storage → Policies**, inspect the private board-asset bucket policies against the migration definitions. Run signed-in owner/editor/viewer and cross-workspace isolation tests using two separate test accounts.

External values required: Supabase project URL, publishable key, project reference/CLI access, Google OAuth client credentials if Google login is enabled, and an approved SMTP provider configuration. Keep secret values in the provider dashboard or encrypted CI/Vercel settings; never paste them into chat or commit them.

### LiveKit hosted signaling and media

1. Create/select an approved LiveKit project. In the project dashboard, copy its **WebSocket URL**, API key and API secret.
2. Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` as server-only environment variables in the staging web host. Do not prefix the API secret with `NEXT_PUBLIC_`.
3. Configure the provider’s required secure WebSocket, UDP/TCP media and TURN options. Validate join/reconnect and media from separate external networks. Local Docker tests use a loopback-only development service and development credentials, which must not be reused.
4. Decide abuse prevention/rate-limit storage. Current limits use process memory and are not sufficient for horizontally scaled/serverless production.

### Vercel staging frontend

1. In Vercel, import `shahed-hassan-fz-rabbi/Hand-Air-Pen` and set the project root to `web/`.
2. Use `npm run build`; no static export is configured. Add the Supabase public values and server-only LiveKit values through **Project → Settings → Environment Variables** for Preview/Staging. Keep Production values unset until release approval.
3. Add the staging domain and mirror it in Supabase redirect allowlists and Google OAuth origins. Require HTTPS before enabling user media on non-local hosts.
4. Add a shared rate-limit backend and an error-monitoring project before opening guest room creation publicly.

## Required architecture work before production

- Choose and deploy a persistent Yjs collaboration service (or a reviewed durable alternative); classroom LiveKit data currently synchronizes only while the room is active and each participant has a local IndexedDB copy.
- Move room creation abuse controls to a shared store and add operational room expiry/abuse controls.
- Review host/guest authorization against hostile clients, especially drawing permissions, invite links, token lifetime, room end/removal and media permissions.
- Add native browser screen-picker/system-audio and physical-device tests, two-user hosted Supabase/RLS checks, backup/restore evidence, cross-browser/device and accessibility checks, and dependency/model-license review. Local generated-track screen-share and simulated signaling reconnect E2E now pass.
- Add CI that runs typecheck, lint, unit tests, local database tests and browser E2E, then a protected staging deployment after credentials are available.

## No credentials needed for the next local work

Local engineering can continue on reconnect/conflict tests, screen-share behavior, persistent Yjs architecture, secure role enforcement, offline quota tests, the teacher-side LAN host, and CI. Hosted account checks are blocked until the project configuration above is supplied through secure provider settings. No secret should be sent in chat.

The exact current environment variable names, public/server-only boundaries, dashboard destinations, verification steps, and one-service-at-a-time sequence are maintained in `STAGING_SETUP_CHECKLIST.md`. The physical test matrix and simulation/physical evidence labels are in `REAL_DEVICE_TEST_PLAN.md`.

## Infrastructure usage estimate

No measured usage estimate is available because staging is not configured and there are no observed class lengths, participant counts, camera rates, screen-share hours, or board storage volumes. For a first estimate, record monthly room minutes, participant-minutes, camera/screen share enabled minutes, and uploaded board bytes from a staging trial; compare those with the current provider plan limits before inviting a class. LiveKit media traffic is likely to dominate active classroom use, while Vercel token endpoints are short requests and Supabase usage depends on signed-in board/auth/storage activity. This is a qualitative planning note, not a price estimate.
